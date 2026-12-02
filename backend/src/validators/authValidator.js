const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const validateRegisterInput = (data) => {
  const errors = [];
  if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
    errors.push('Name is required');
  }
  if (!data.email || typeof data.email !== 'string' || !EMAIL_REGEX.test(data.email.trim())) {
    errors.push('A valid email address is required');
  }
  if (!data.password || typeof data.password !== 'string' || data.password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }
  if (data.role && !['learner', 'teacher', 'admin'].includes(data.role)) {
    errors.push('Role must be one of: learner, teacher, admin');
  }
  return {
    isValid: errors.length === 0,
    errors,
  };
};

export const validateLoginInput = (data) => {
  const errors = [];
  if (!data.email || typeof data.email !== 'string' || !EMAIL_REGEX.test(data.email.trim())) {
    errors.push('A valid email address is required');
  }
  if (!data.password || typeof data.password !== 'string' || data.password.trim() === '') {
    errors.push('Password is required');
  }
  return {
    isValid: errors.length === 0,
    errors,
  };
};
