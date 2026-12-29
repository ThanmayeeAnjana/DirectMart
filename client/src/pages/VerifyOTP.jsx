
import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import api from '../api/axios';
import './VerifyOTP.css';

export default function VerifyOTP() {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    location.state?.email || ''
  );

  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);

  useEffect(() => {
    if (secondsLeft <= 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsLeft]);

  const formatTime = () => {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleVerify = async (e) => {
    e.preventDefault();

    setError('');
    setMessage('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setError('Please enter a valid 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post('/auth/verify-otp', {
        email: email.trim(),
        otp,
      });

      setMessage(res.data.message);

      setTimeout(() => {
        navigate('/login', {
          state: { email: email.trim() },
        });
      }, 1500);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        'OTP verification failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setMessage('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setResending(true);

    try {
      const res = await api.post('/auth/resend-otp', {
        email: email.trim(),
      });

      setMessage(res.data.message);
      setOtp('');
      setSecondsLeft(300);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to resend OTP. Please try again.'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="otp-page">
      <div className="otp-container">

        <div className="otp-icon">✉️</div>

        <h1>Verify Your Email</h1>

        <p className="otp-description">
          We've sent a 6-digit verification code
          to your email address.
        </p>

        <form onSubmit={handleVerify} className="otp-form">

          <label htmlFor="email">
            Email address
          </label>

          <input
            id="email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="otp">
            Enter OTP
          </label>

          <input
            id="otp"
            type="text"
            inputMode="numeric"
            maxLength="6"
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            required
          />

          <p className="otp-timer">
            {secondsLeft > 0
              ? `OTP expires in ${formatTime()}`
              : 'OTP may have expired. Request a new OTP.'}
          </p>

          {error && (
            <div className="otp-error">
              {error}
            </div>
          )}

          {message && (
            <div className="otp-success">
              {message}
            </div>
          )}

          <button
            type="submit"
            className="otp-verify-button"
            disabled={loading}
          >
            {loading ? 'Verifying...' : 'Verify Email'}
          </button>

        </form>

        <div className="otp-resend">
          <p>Didn't receive the OTP?</p>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
          >
            {resending ? 'Sending...' : 'Resend OTP'}
          </button>
        </div>

        <Link to="/login" className="otp-login-link">
          Back to Login
        </Link>

      </div>
    </main>
  );
}
