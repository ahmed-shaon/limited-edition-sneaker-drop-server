import * as authService from '../services/auth.service.js';

/**
 * POST /api/auth/register
 */
export const handleRegister = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // --- Validation ---
    const errors = [];

    if (!username || typeof username !== 'string' || username.trim() === '') {
      errors.push('username is required.');
    } else if (username.trim().length < 3 || username.trim().length > 50) {
      errors.push('username must be between 3 and 50 characters.');
    }

    if (!email || typeof email !== 'string' || email.trim() === '') {
      errors.push('email is required.');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.push('email must be a valid email address.');
    }

    if (!password || typeof password !== 'string' || password.trim() === '') {
      errors.push('password is required.');
    } else if (password.length < 8) {
      errors.push('password must be at least 8 characters.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ success: false, errors });
    }
    // --- End Validation ---

    const result  = await authService.registerUser({
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
    });

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      data: result ,
    });
  } catch (error) {
    if (error.message === 'EMAIL_TAKEN') {
      return res.status(409).json({ success: false, message: 'Email is already in use.' });
    }
    if (error.message === 'USERNAME_TAKEN') {
      return res.status(409).json({ success: false, message: 'Username is already taken.' });
    }
    console.error('[handleRegister]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * POST /api/auth/login
 */
export const handleLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // --- Validation ---
    const errors = [];

    if (!email || typeof email !== 'string' || email.trim() === '') {
      errors.push('email is required.');
    }

    if (!password || typeof password !== 'string' || password.trim() === '') {
      errors.push('password is required.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ success: false, errors });
    }
    // --- End Validation ---

    const result = await authService.loginUser({
      email: email.trim().toLowerCase(),
      password,
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: result,
    });
  } catch (error) {
    if (error.message === 'INVALID_CREDENTIALS') {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    console.error('[handleLogin]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};