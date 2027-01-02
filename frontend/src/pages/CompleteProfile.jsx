import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { completeProfile } from '../util/gardenersApi';
import { fetchUser } from '../store/avatarSlice';
import { SUBJECT_VALUES, subjectLabel } from '../util/subjectLabel';
import AuthShell, { Field, FormNote, SubmitButton, inputClass } from '../components/AuthShell';

const SUBJECTS = SUBJECT_VALUES; // stored values; shown as research-area labels
const ROLE_WORDS = { apprentice: 'apprentice', botanist: 'botanist', apprentice_botanist: 'apprentice botanist' };
const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];

export default function CompleteProfile() {
  const { user } = useSelector((state) => state.avatar);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const isBotanist = user?.role === 'botanist';

  const [form, setForm] = useState({
    email: user?.email || '',
    Fname: '',
    Lname: '',
    age: '',
    gender: '',
    Expertise: SUBJECTS[0],
    Subjects: SUBJECTS[0],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const found = {};
    if (!form.Fname.trim()) found.Fname = 'Enter your first name.';
    if (!form.Lname.trim()) found.Lname = 'Enter your last name.';
    const ageNum = Number(form.age);
    if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) found.age = 'Enter a whole number from 1 to 120.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);

    try {
      await completeProfile( {
        email: form.email,
        Fname: form.Fname.trim(),
        Lname: form.Lname.trim(),
        age: ageNum,
        gender: form.gender || 'Prefer not to say',
        Expertise: isBotanist ? form.Expertise : undefined,
        Subjects: !isBotanist ? form.Subjects : undefined,
      });

      await dispatch(fetchUser());
      navigate('/profile');
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not save profile. Please try again.';
      if (/^age/i.test(msg)) setErrors({ age: msg });
      else setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const describe = (name) => (errors[name] ? `setup-${name}-error` : undefined);

  return (
    <AuthShell
      step="Folio setup · 02 / 02"
      headline={<>Complete Your<br />Profile</>}
      blurb={`Just a few more details as ${user?.role === 'apprentice_botanist' ? 'an' : 'a'} ${ROLE_WORDS[user?.role] || 'gardener'}.`}
    >
      <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-4">
        {error && <FormNote>{error}</FormNote>}

        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="setup-Fname" label="First name" error={errors.Fname}>
            <input
              id="setup-Fname" type="text" name="Fname" autoComplete="given-name" value={form.Fname} onChange={handleChange}
              aria-invalid={Boolean(errors.Fname)} aria-describedby={describe('Fname')} className={inputClass(errors.Fname)}
            />
          </Field>
          <Field id="setup-Lname" label="Last name" error={errors.Lname}>
            <input
              id="setup-Lname" type="text" name="Lname" autoComplete="family-name" value={form.Lname} onChange={handleChange}
              aria-invalid={Boolean(errors.Lname)} aria-describedby={describe('Lname')} className={inputClass(errors.Lname)}
            />
          </Field>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="setup-age" label="Age" error={errors.age}>
            <input
              id="setup-age" type="number" inputMode="numeric" name="age" min="1" max="120" value={form.age} onChange={handleChange}
              aria-invalid={Boolean(errors.age)} aria-describedby={describe('age')} className={`${inputClass(errors.age)} tabular-nums`}
            />
          </Field>
          <Field id="setup-gender" label="Gender (optional)">
            <select id="setup-gender" name="gender" value={form.gender} onChange={handleChange} className={`${inputClass(false)} cursor-pointer`}>
              <option value="">Choose not to say</option>
              {GENDERS.filter((g) => g !== 'Prefer not to say').map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="setup-focus" label="Research focus">
          <select
            id="setup-focus" name={isBotanist ? 'Expertise' : 'Subjects'} value={isBotanist ? form.Expertise : form.Subjects}
            onChange={handleChange} className={`${inputClass(false)} cursor-pointer`}
          >
            {SUBJECTS.map((subject) => (
              <option key={subject} value={subject}>
                {subjectLabel(subject)}
              </option>
            ))}
          </select>
        </Field>

        <div className="pt-2">
          <SubmitButton loading={loading} idle="Finish Setup" busy="Saving..." />
        </div>
      </form>
    </AuthShell>
  );
}
