// ===================== REPORT CARD MODAL =====================
function openReportCardModal(sectionKey = 'primary') {
    const availableStudents = store.currentRole === 'admin' || store.currentRole === 'teacher'
        ? store.students
        : [getCurrentStudent()].filter(Boolean);
    const student = availableStudents[0];
    if (!student) {
        showToast('No student record is available for this report.', 'error');
        return;
    }
    renderReportCard(student.id, sectionKey, availableStudents.length > 1);
    document.getElementById('reportCardModal').classList.remove('hidden');
}

function reportCardTermKey(term) {
    return String(term || '').trim().toLowerCase();
}

function getReportCardAttendance(student, term) {
    const termKey = reportCardTermKey(term);
    const className = String(studentClassName(student) || '').trim().toLowerCase();
    const records = Object.values(store.dailyAttendance || {}).flat().filter(record =>
        record.date &&
        (!termKey || !record.term || reportCardTermKey(record.term) === termKey)
    );
    const classRecords = records.filter(record =>
        className && String(record.className || '').trim().toLowerCase() === className
    );
    const studentRecords = records.filter(record =>
        record.studentId === student.id && typeof record.present === 'boolean'
    );
    const schoolDates = new Set(classRecords.map(record => record.date));
    if (!schoolDates.size) {
        studentRecords.forEach(record => schoolDates.add(record.date));
    }
    const presentDates = new Set(studentRecords
        .filter(record => record.present && schoolDates.has(record.date))
        .map(record => record.date));
    const schoolDays = schoolDates.size;
    return {
        schoolDays,
        presentDays: presentDates.size,
        attendancePercentage: schoolDays ? Math.round(presentDates.size / schoolDays * 100) : null,
        weeksOpened: schoolDays / 5
    };
}

function reportCardGradeRemark(score) {
    return {
        A: 'Excellent',
        B: 'Outstanding',
        C: 'Good',
        D: 'Pass',
        F: 'Needs Improvement'
    }[gradeLetter(score)];
}

function renderReportCard(studentId, sectionKey, canSelectStudent) {
    const student = store.students.find(item => item.id === studentId);
    if (!student) {
        showToast('The selected student record could not be found.', 'error');
        return;
    }
    const studentGrades = store.grades.filter(grade => grade.studentId === student.id);
    const configuredYear = String(store.settings.academicYear || '').trim();
    const yearGrades = studentGrades.filter(grade =>
        !configuredYear || !String(grade.academicYear || '').trim() ||
        String(grade.academicYear).trim() === configuredYear
    );
    const configuredTerm = String(store.settings.term || '').trim();
    const gradeTerms = [...new Set(yearGrades.map(grade => String(grade.term || '').trim()).filter(Boolean))];
    const reportTerm = configuredTerm || (gradeTerms.length === 1 ? gradeTerms[0] : gradeTerms.length ? 'All Terms' : 'Current Term');
    const termKey = reportTerm === 'All Terms' ? '' : reportCardTermKey(reportTerm);
    const grades = yearGrades.filter(grade =>
        !termKey || !String(grade.term || '').trim() || reportCardTermKey(grade.term) === termKey
    );
    const reportGrades = buildGradeResultRows(grades);
    const completedGrades = reportGrades.filter(grade => grade.score !== null);
    const average = completedGrades.length
        ? Math.round(completedGrades.reduce((sum, grade) => sum + grade.score, 0) / completedGrades.length)
        : null;
    const attendance = getReportCardAttendance(student, termKey);
    const weeksOpened = Number.isInteger(attendance.weeksOpened)
        ? String(attendance.weeksOpened)
        : attendance.weeksOpened.toFixed(1);
    const sectionName = sectionKey === 'seniorSecondary' ? 'Senior Secondary' : 'Primary Section';
    const schoolName = String(store.settings.schoolName || '').trim() || 'School';
    document.getElementById('reportCardContent').innerHTML = `
        <div class="space-y-5">
            ${canSelectStudent ? `<label class="flex flex-wrap items-center gap-3 text-sm"><span class="font-medium text-slate-700">Student</span><select onchange="renderReportCard(this.value, '${sectionKey}', true)" class="rounded-lg border px-3 py-2">${store.students.map(item => `<option value="${escapeHTML(item.id)}" ${item.id === student.id ? 'selected' : ''}>${escapeHTML(item.name)}</option>`).join('')}</select></label>` : ''}
            <div class="border-b border-primary-200 pb-4 text-center"><p class="text-sm font-semibold uppercase tracking-widest text-primary-700">${escapeHTML(schoolName)}</p><h2 class="mt-2 text-xl font-bold text-slate-800">${sectionName} Academic Report</h2><p class="mt-1 text-sm text-slate-500">Academic year ${escapeHTML(store.settings.academicYear)} · ${escapeHTML(reportTerm)}</p></div>
            <div class="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2"><p><strong>Student:</strong> ${escapeHTML(student.name)}</p><p><strong>Student ID:</strong> ${escapeHTML(student.id)}</p><p><strong>Class:</strong> ${escapeHTML(studentClassName(student))}</p><p><strong>Parent / Guardian:</strong> ${escapeHTML(student.parent || 'Not provided')}</p></div>
            <div class="overflow-x-auto rounded-lg border border-slate-200"><table class="w-full text-left text-sm"><thead class="bg-primary-50 text-slate-700"><tr><th class="px-3 py-2">Subject</th><th class="px-3 py-2">CA / Test</th><th class="px-3 py-2">Exam</th><th class="px-3 py-2">Score</th><th class="px-3 py-2">Grade</th><th class="px-3 py-2">Remark</th></tr></thead><tbody class="divide-y divide-slate-100">${reportGrades.map(grade => {
                const hasComponents = grade.componentType === 'components';
                const testScore = hasComponents
                    ? formatGradeComponentScore(grade.testScore, grade.testMaximum)
                    : '—';
                const examScore = hasComponents
                    ? formatGradeComponentScore(grade.examScore, grade.examMaximum)
                    : '—';
                const gradeValue = grade.score === null ? '—' : gradeLetter(grade.score);
                const remark = grade.score !== null
                    ? reportCardGradeRemark(grade.score)
                    : grade.testScore === null ? 'Awaiting CA / Test' : 'Awaiting exam';
                return `<tr><td class="px-3 py-2">${escapeHTML(grade.subject)}</td><td class="px-3 py-2">${testScore}</td><td class="px-3 py-2">${examScore}</td><td class="px-3 py-2">${grade.score === null ? '—' : `${formatGradeScore(grade.score)}%`}</td><td class="px-3 py-2 font-semibold text-primary-700">${gradeValue}</td><td class="px-3 py-2">${remark}</td></tr>`;
            }).join('') || '<tr><td colspan="6" class="px-3 py-5 text-center text-slate-500">No grades recorded for this student.</td></tr>'}</tbody></table><p class="px-3 py-2 text-xs text-slate-500">CA / Test and exam are shown as points earned out of their maximum weighting.</p></div>
            <div class="grid grid-cols-2 gap-3 rounded-lg bg-primary-50 p-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
                <span>Attendance: <strong>${attendance.attendancePercentage === null ? 'Not recorded' : `${attendance.attendancePercentage}%`}</strong><span class="mt-1 block text-xs text-slate-500">${attendance.presentDays}/${attendance.schoolDays} days present</span></span>
                <span>School opened: <strong>${attendance.schoolDays} days</strong></span>
                <span>Weeks opened: <strong>${weeksOpened}</strong></span>
                <span>Subjects: <strong>${reportGrades.length}</strong></span>
                <span>Average: <strong>${average === null ? 'Not available' : `${average}%`}</strong>${average === null ? '' : ` (${gradeLetter(average)})`}</span>
            </div>
        </div>`;
}

function closeReportCardModal() {
    document.getElementById('reportCardModal').classList.add('hidden');
}
