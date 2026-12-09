/*
 * CalorieCalk - calorie calculator (Views/Home/Index.cshtml).
 *
 * Uses the Mifflin-St Jeor formula:
 *   BMR = 10 x weight(kg) + 6.25 x height(cm) - 5 x age + 5     (male)
 *   BMR = 10 x weight(kg) + 6.25 x height(cm) - 5 x age - 161   (female)
 * Daily calories = BMR x activity factor.
 */
(function () {
    'use strict';

    const form = document.getElementById('calcForm');
    if (!form) return;

    const $ = (id) => document.getElementById(id);

    const FIELDS = {
        age: { min: 15, max: 100 },
        weight: { min: 30, max: 300 },
        height: { min: 100, max: 250 }
    };

    // Don't suggest eating less than this to lose weight (common health guideline).
    const MIN_CALORIES = { Male: 1500, Female: 1200 };
    const DEFICIT = 500; // about 0.5 kg per week

    const format = (n) => Math.round(n).toLocaleString();

    /** Reads and checks one number field. Returns the number, or null (and marks the field red). */
    function readField(id, showErrors) {
        const input = $(id);
        const { min, max } = FIELDS[id];
        const value = input.valueAsNumber;
        const ok = Number.isFinite(value) && value >= min && value <= max;
        if (showErrors) input.classList.toggle('is-invalid', !ok);
        return ok ? value : null;
    }

    function readForm(showErrors) {
        const values = {
            age: readField('age', showErrors),
            weight: readField('weight', showErrors),
            height: readField('height', showErrors),
            gender: $('gender').value,
            activity: parseFloat($('activity').value)
        };
        const valid = values.age !== null && values.weight !== null && values.height !== null;
        return valid ? values : null;
    }

    function bmiCategory(bmi) {
        if (bmi < 18.5) return { text: 'Underweight', css: 'bg-info text-dark' };
        if (bmi < 25) return { text: 'Healthy weight', css: 'bg-success' };
        if (bmi < 30) return { text: 'Overweight', css: 'bg-warning text-dark' };
        return { text: 'Obese', css: 'bg-danger' };
    }

    function calculate(v) {
        let bmr = 10 * v.weight + 6.25 * v.height - 5 * v.age;
        bmr += v.gender === 'Male' ? 5 : -161;

        const maintain = bmr * v.activity;
        const minimum = MIN_CALORIES[v.gender] || 1200;
        const lose = Math.max(minimum, maintain - DEFICIT);
        const gain = maintain + DEFICIT;
        const bmi = v.weight / Math.pow(v.height / 100, 2);

        return { bmr, maintain, lose, loseLimited: maintain - DEFICIT < minimum, minimum, gain, bmi };
    }

    function show(v, r) {
        $('calorieOutput').textContent = format(r.maintain);
        $('loseOutput').textContent = format(r.lose);
        $('gainOutput').textContent = format(r.gain);
        $('bmrOutput').textContent = format(r.bmr);
        $('bmiOutput').textContent = r.bmi.toFixed(1);

        const note = $('loseNote');
        note.textContent = r.loseLimited
            ? `To lose weight safely, don't go below about ${format(r.minimum)} kcal a day. Moving more works better than eating less here.`
            : '';
        note.classList.toggle('d-none', !r.loseLimited);

        const badge = $('bmiCategory');
        if (v.age >= 18) {
            const cat = bmiCategory(r.bmi);
            badge.textContent = cat.text;
            badge.className = `badge ${cat.css}`;
        } else {
            // Adult BMI categories don't apply to teenagers (they use age-based charts).
            badge.textContent = 'under 18: ask a doctor about BMI';
            badge.className = 'badge bg-secondary';
        }

        $('resultBox').classList.remove('d-none');
    }

    // Calculate button or Enter key
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = readForm(true);
        if (!v) {
            const firstBad = form.querySelector('.is-invalid');
            if (firstBad) firstBad.focus();
            return;
        }
        show(v, calculate(v));
    });

    // Remove the red mark as soon as the value is OK, and keep the results up to date while you edit
    // (also fires when you change Gender or Activity).
    form.addEventListener('input', (e) => {
        if (e.target.classList.contains('is-invalid')) readField(e.target.id, true);
        if (!$('resultBox').classList.contains('d-none')) {
            const v = readForm(false);
            if (v) show(v, calculate(v));
        }
    });
})();
