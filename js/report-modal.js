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
    renderReportCard(student.id, sectionKey, availableStudents.length > 1, false);
    document.getElementById('reportCardSaveButton')?.classList.add('hidden');
    document.getElementById('reportCardModal').classList.remove('hidden');
}

function openEditableReportCard(studentId) {
    renderReportCard(studentId, 'primary', false, true);
    document.getElementById('reportCardSaveButton')?.classList.remove('hidden');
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

function renderReportCard(studentId, sectionKey, canSelectStudent, editable = false) {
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
    const resultTestWeight = getResultFormatForTerm(reportTerm);
    const resultExamMaximum = 100 - resultTestWeight;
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
    const reportTermInput = configuredTerm || (reportTerm === 'All Terms' ? '' : reportTerm);
    const renderGradeRow = (grade, index) => {
        const hasComponents = grade.componentType === 'components';
        const testScore = hasComponents ? grade.testScore : null;
        const examScore = hasComponents ? grade.examScore : null;
        const testMaximum = resultTestWeight;
        const examMaximum = resultExamMaximum;
        const total = grade.componentType === 'legacy' && editable ? null : grade.score;
        const gradeValue = total === null ? '—' : gradeLetter(total);
        const remark = total !== null
            ? reportCardGradeRemark(total)
            : testScore === null ? 'Awaiting CA / Test' : 'Awaiting exam';
        if (!editable) {
            return `<tr><td class="px-3 py-2">${escapeHTML(grade.subject)}</td><td class="px-3 py-2">${hasComponents ? formatGradeComponentScore(testScore, testMaximum) : '—'}</td><td class="px-3 py-2">${hasComponents ? formatGradeComponentScore(examScore, examMaximum) : '—'}</td><td class="px-3 py-2" data-report-score data-score="${total === null ? '' : total}">${total === null ? '—' : `${formatGradeScore(total)}%`}</td><td class="px-3 py-2 font-semibold text-primary-700" data-report-grade>${gradeValue}</td><td class="px-3 py-2" data-report-remark>${remark}</td>${editable ? '<td class="px-3 py-2 text-xs text-slate-500">Previously recorded</td>' : ''}</tr>`;
        }
        return `<tr data-grade-row data-term="${escapeHTML(grade.term || reportTermInput)}">
            <td class="px-3 py-2 font-medium"><span>${escapeHTML(grade.subject)}</span><button type="button" onclick="removeReportGradeRow(this)" class="ml-2 text-slate-400 hover:text-red-600" aria-label="Remove ${escapeHTML(grade.subject)}"><i class="fas fa-times"></i></button></td>
            <td class="px-3 py-2"><input data-grade-test type="number" min="0" max="${testMaximum}" step="0.01" value="${testScore === null ? '' : testScore}" oninput="updateReportCardGradePreview(this)" class="w-24 rounded border px-2 py-1" aria-label="${escapeHTML(grade.subject)} CA / Test score out of ${testMaximum}"></td>
            <td class="px-3 py-2"><input data-grade-exam type="number" min="0" max="${examMaximum}" step="0.01" value="${examScore === null ? '' : examScore}" oninput="updateReportCardGradePreview(this)" class="w-24 rounded border px-2 py-1" aria-label="${escapeHTML(grade.subject)} exam score out of ${examMaximum}"></td>
            <td class="px-3 py-2 font-semibold" data-report-score data-score="${total === null ? '' : total}">${total === null ? '—' : `${formatGradeScore(total)}%`}</td>
            <td class="px-3 py-2 font-semibold text-primary-700" data-report-grade>${gradeValue}</td>
            <td class="px-3 py-2" data-report-remark>${remark}</td>
        </tr>`;
    };
    const editableNewRow = editable
        ? `<tr data-grade-row data-new-grade-row>
            <td class="px-3 py-2"><div class="flex items-center gap-1"><input data-grade-subject maxlength="100" placeholder="New subject" class="w-36 rounded border px-2 py-1" aria-label="New subject"><button type="button" onclick="removeReportGradeRow(this)" class="text-slate-400 hover:text-red-600" aria-label="Remove new subject"><i class="fas fa-times"></i></button></div></td>
            <td class="px-3 py-2"><input data-grade-test type="number" min="0" max="${resultTestWeight}" step="0.01" oninput="updateReportCardGradePreview(this)" class="w-24 rounded border px-2 py-1" aria-label="New subject CA / Test score out of ${resultTestWeight}"></td>
            <td class="px-3 py-2"><input data-grade-exam type="number" min="0" max="${resultExamMaximum}" step="0.01" oninput="updateReportCardGradePreview(this)" class="w-24 rounded border px-2 py-1" aria-label="New subject exam score out of ${resultExamMaximum}"></td>
            <td class="px-3 py-2 font-semibold" data-report-score data-score="">—</td>
            <td class="px-3 py-2 font-semibold text-primary-700" data-report-grade>—</td>
            <td class="px-3 py-2" data-report-remark>Awaiting CA / Test and exam</td>
        </tr>`
        : '';
    if (editable) {
        const saveButton = document.getElementById('reportCardSaveButton');
        saveButton?.classList.remove('hidden');
    } else {
        document.getElementById('reportCardSaveButton')?.classList.add('hidden');
    }
    document.getElementById('reportCardContent').innerHTML = `
        <div class="space-y-5">
            ${editable ? `<span class="hidden" data-editable-current-student="${escapeHTML(student.id)}"></span>` : ''}
            ${canSelectStudent ? `<label class="flex flex-wrap items-center gap-3 text-sm"><span class="font-medium text-slate-700">Student</span><select onchange="renderReportCard(this.value, '${sectionKey}', true)" class="rounded-lg border px-3 py-2">${store.students.map(item => `<option value="${escapeHTML(item.id)}" ${item.id === student.id ? 'selected' : ''}>${escapeHTML(item.name)}</option>`).join('')}</select></label>` : ''}
            ${editable ? `<label class="flex flex-wrap items-center gap-3 text-sm"><span class="font-medium text-slate-700">Term for new subjects</span><input id="reportGradeTerm" value="${escapeHTML(reportTermInput)}" required class="rounded-lg border px-3 py-2"></label>` : ''}
            <div class="border-b border-primary-200 pb-4 text-center"><p class="text-sm font-semibold uppercase tracking-widest text-primary-700">${escapeHTML(schoolName)}</p><h2 class="mt-2 text-xl font-bold text-slate-800">${sectionName} Academic Report</h2><p class="mt-1 text-sm text-slate-500">Academic year ${escapeHTML(store.settings.academicYear)} · ${escapeHTML(reportTerm)}</p></div>
            <div class="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2"><p><strong>Student:</strong> ${escapeHTML(student.name)}</p><p><strong>Student ID:</strong> ${escapeHTML(student.id)}</p><p><strong>Class:</strong> ${escapeHTML(studentClassName(student))}</p><p><strong>Parent / Guardian:</strong> ${escapeHTML(student.parent || 'Not provided')}</p></div>
            <div class="overflow-x-auto rounded-lg border border-slate-200"><table class="w-full text-left text-sm"><thead class="bg-primary-50 text-slate-700"><tr><th class="px-3 py-2">Subject</th><th class="px-3 py-2">CA / Test (${resultTestWeight})${editable ? ' score' : ''}</th><th class="px-3 py-2">Exam (${resultExamMaximum})${editable ? ' score' : ''}</th><th class="px-3 py-2">Score</th><th class="px-3 py-2">Grade</th><th class="px-3 py-2">Remark</th></tr></thead><tbody class="divide-y divide-slate-100">${reportGrades.map(renderGradeRow).join('')}${editable ? editableNewRow : ''}${!reportGrades.length && !editable ? '<tr><td colspan="6" class="px-3 py-5 text-center text-slate-500">No grades recorded for this student.</td></tr>' : ''}</tbody></table><p class="px-3 py-2 text-xs text-slate-500">This term uses ${resultTestWeight}% CA / Test and ${resultExamMaximum}% exam weighting. The total, grade, and remark update automatically.</p></div>
            <div class="grid grid-cols-2 gap-3 rounded-lg bg-primary-50 p-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
                <span>Attendance: <strong>${attendance.attendancePercentage === null ? 'Not recorded' : `${attendance.attendancePercentage}%`}</strong><span class="mt-1 block text-xs text-slate-500">${attendance.presentDays}/${attendance.schoolDays} days present</span></span>
                <span>School opened: <strong>${attendance.schoolDays} days</strong></span>
                <span>Weeks opened: <strong>${weeksOpened}</strong></span>
                <span>Subjects: <strong>${reportGrades.length}</strong></span>
                <span>Average: <strong id="reportCardAverage">${average === null ? 'Not available' : `${average}%`}</strong>${average === null ? '' : ` (${gradeLetter(average)})`}</span>
            </div>
        </div>`;
}

function updateReportCardGradeWeight(select) {
    const row = select.closest('[data-grade-row]');
    if (!row) return;
    const testMaximum = Number(select.value);
    const examMaximum = 100 - testMaximum;
    const testInput = row.querySelector('[data-grade-test]');
    const examInput = row.querySelector('[data-grade-exam]');
    testInput.max = String(testMaximum);
    examInput.max = String(examMaximum);
    testInput.setAttribute('aria-label', `New subject CA / Test score out of ${testMaximum}`);
    examInput.setAttribute('aria-label', `New subject exam score out of ${examMaximum}`);
    updateReportCardGradePreview(testInput);
}

function removeReportGradeRow(button) {
    const row = button.closest('[data-grade-row]');
    if (!row) return;
    if (!row.hasAttribute('data-new-grade-row')) {
        const subject = String(row.querySelector('td span')?.textContent || row.querySelector('td')?.textContent || '').trim();
        if (subject) {
            const content = document.getElementById('reportCardContent');
            const removed = new Set(JSON.parse(content?.dataset.removedSubjects || '[]'));
            removed.add(subject);
            content.dataset.removedSubjects = JSON.stringify([...removed]);
            content.dataset.removedSubjectsLower = JSON.stringify([...removed].map(value => value.toLowerCase()));
        }
    }
    row.remove();
    updateReportCardAveragePreview();
}

function updateReportCardAveragePreview() {
    const scores = [...document.querySelectorAll('#reportCardContent [data-report-score]')]
        .map(cell => cell.dataset.score)
        .filter(value => value !== '' && Number.isFinite(Number(value)))
        .map(Number);
    const average = scores.length
        ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
        : null;
    const averageElement = document.getElementById('reportCardAverage');
    if (averageElement) averageElement.textContent = average === null ? 'Not available' : `${average}%`;
}

function updateReportCardGradePreview(input) {
    const row = input.closest('[data-grade-row]');
    if (!row) return;
    const testInput = row.querySelector('[data-grade-test]');
    const examInput = row.querySelector('[data-grade-exam]');
    const testMaximum = Number(testInput.max);
    const examMaximum = Number(examInput.max);
    const testScore = testInput.value === '' ? null : Number(testInput.value);
    const examScore = examInput.value === '' ? null : Number(examInput.value);
    const invalid = (testScore !== null && (!Number.isFinite(testScore) || testScore < 0 || testScore > testMaximum)) ||
        (examScore !== null && (!Number.isFinite(examScore) || examScore < 0 || examScore > examMaximum));
    const complete = !invalid && testScore !== null && examScore !== null;
    const total = complete ? testScore + examScore : null;
    const scoreCell = row.querySelector('[data-report-score]');
    const gradeCell = row.querySelector('[data-report-grade]');
    const remarkCell = row.querySelector('[data-report-remark]');
    scoreCell.dataset.score = total === null ? '' : String(total);
    scoreCell.textContent = invalid ? 'Check score' : total === null ? '—' : `${formatGradeScore(total)}%`;
    gradeCell.textContent = total === null ? '—' : gradeLetter(total);
    remarkCell.textContent = total !== null
        ? reportCardGradeRemark(total)
        : testScore === null ? 'Awaiting CA / Test' : 'Awaiting exam';
    scoreCell.classList.toggle('text-red-600', invalid);

    updateReportCardAveragePreview();
}

async function saveEditableReportCard() {
    const studentSelect = document.querySelector('#reportCardContent select[onchange^="renderReportCard"]');
    const studentId = studentSelect?.value || document.querySelector('[data-editable-student-id]')?.dataset.editableStudentId;
    const activeStudent = store.students.find(student =>
        student.id === studentId ||
        document.querySelector('#reportCardContent [data-editable-current-student]')?.dataset.editableCurrentStudent === student.id
    );
    const rows = [...document.querySelectorAll('#reportCardContent [data-grade-row]')];
    if (!activeStudent && rows.length) {
        showToast('Could not identify the student report card.', 'error');
        return;
    }
    const resolvedStudentId = activeStudent?.id || studentId;
    if (!resolvedStudentId) {
        showToast('Could not identify the student report card.', 'error');
        return;
    }
    const requests = [];
    const defaultTerm = String(document.getElementById('reportGradeTerm')?.value || store.settings.term || '').trim();
    for (const row of rows) {
        const subject = String(row.querySelector('[data-grade-subject]')?.value || row.querySelector('td')?.textContent || '').trim();
        const testInput = row.querySelector('[data-grade-test]');
        const examInput = row.querySelector('[data-grade-exam]');
        const testRaw = testInput.value.trim();
        const examRaw = examInput.value.trim();
        if (!subject || (!testRaw && !examRaw)) continue;
        if (!subject) {
            showToast('Enter a subject for every row you are saving.', 'error');
            return;
        }
        const weight = Number(row.querySelector('[data-grade-weight]')?.value || testInput.max);
        const testMaximum = weight;
        const examMaximum = 100 - weight;
        const testScore = testRaw === '' ? null : Number(testRaw);
        const examScore = examRaw === '' ? null : Number(examRaw);
        if (![30, 40].includes(weight) ||
            (testScore !== null && (!Number.isFinite(testScore) || testScore < 0 || testScore > testMaximum)) ||
            (examScore !== null && (!Number.isFinite(examScore) || examScore < 0 || examScore > examMaximum))) {
            showToast(`${subject}: CA / Test must be 0–${testMaximum} and exam 0–${examMaximum}.`, 'error');
            return;
        }
        const term = row.dataset.term || defaultTerm;
        if (!term) {
            showToast(`Enter the term for ${subject}.`, 'error');
            return;
        }
        const total = testScore !== null && examScore !== null ? testScore + examScore : null;
        if (testScore !== null) requests.push({
            studentId: resolvedStudentId, subject, assessment: 'CA / Test', assessmentType: 'Test',
            testWeight: weight, score: testScore, term,
            remark: total === null ? '' : reportCardGradeRemark(total)
        });
        if (examScore !== null) requests.push({
            studentId: resolvedStudentId, subject, assessment: 'Exam', assessmentType: 'Exam',
            testWeight: weight, score: examScore, term,
            remark: total === null ? '' : reportCardGradeRemark(total)
        });
    }
    const removedSubjects = JSON.parse(document.getElementById('reportCardContent')?.dataset.removedSubjects || '[]');
    if (!requests.length && !removedSubjects.length) {
        showToast('Enter at least one CA / Test or exam score or remove a subject.', 'error');
        return;
    }
    const saveButton = document.getElementById('reportCardSaveButton');
    saveButton.disabled = true;
    saveButton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Saving grades…';
    try {
        await Promise.all(removedSubjects.map(subject => apiRequest(
            `/academics/grades?studentId=${encodeURIComponent(resolvedStudentId)}&subject=${encodeURIComponent(subject)}&term=${encodeURIComponent(defaultTerm)}&academicYear=${encodeURIComponent(store.settings.academicYear || '')}`,
            { method: 'DELETE' }
        )));
        await Promise.all(requests.map(payload => apiRequest('/academics/grades', {
            method: 'POST',
            body: JSON.stringify(payload)
        })));
        await loadStoreData();
        const content = document.getElementById('reportCardContent');
        if (content) content.dataset.removedSubjects = '[]';
        renderReportCard(resolvedStudentId, 'primary', false, true);
        showToast('Grades saved. Total, grade, and remark are updated.', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        saveButton.disabled = false;
        saveButton.innerHTML = '<i class="fas fa-save mr-2"></i> Save grades';
    }
}

function closeReportCardModal() {
    document.getElementById('reportCardModal').classList.add('hidden');
    document.getElementById('reportCardSaveButton')?.classList.add('hidden');
}
