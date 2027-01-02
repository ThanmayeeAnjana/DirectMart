
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api/axios';
import './Signup.css';

export default function Signup() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'buyer',
    phone: '',
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm({
      ...form,
      [name]: value,
    });

    setError('');
  };

  // Get seller's current location
  const getSellerLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(
          new Error('Geolocation is not supported by your browser.')
        );
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            type: 'Point',
            coordinates: [
              position.coords.longitude,
              position.coords.latitude,
            ],
          });
        },
        (err) => {
          if (err.code === 1) {
            reject(
              new Error(
                'Location permission denied. Please allow location access to register as a seller.'
              )
            );
          } else if (err.code === 2) {
            reject(
              new Error(
                'Your location is currently unavailable. Please try again.'
              )
            );
          } else {
            reject(
              new Error(
                'Location request timed out. Please try again.'
              )
            );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');

    // Validate seller phone number
    if (form.role === 'seller') {
      const phoneRegex = /^\+?[0-9]{10,15}$/;

      if (!phoneRegex.test(form.phone.trim())) {
        setError('Please enter a valid phone number (10-15 digits).');
        return;
      }
    }

    setLoading(true);

    try {
      let signupData = { ...form };

      // Get location only for sellers
      if (form.role === 'seller') {
        setError('');

        const location = await getSellerLocation();

        signupData = {
          ...form,
          location,
        };
      }

      const res = await api.post('/auth/signup', signupData);

      navigate('/verify-otp', {
        state: { email: res.data.email },
      });

<<<<<<< HEAD
=======
      navigate('/verify-otp', {
        state: { email: res.data.email },
      });
>>>>>>> origin/feature/auth
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Signup failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="signup-page">
      <div className="signup-container">

        <div className="signup-intro">
          <div className="signup-brand-icon">🌿</div>
          <h1>Join DirectMart</h1>
          <p>
            Create your account and connect directly
            with your local community.
          </p>
        </div>

        <div className="signup-card">

          <div className="signup-card-header">
            <h2>Create your account</h2>
            <p>It only takes a minute to get started.</p>
          </div>

          {error && (
            <div className="signup-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="signup-form">

            <div className="signup-form-group">
              <label htmlFor="name">Full name</label>
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Enter your name"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="signup-form-group">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="signup-form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Create a password"
                value={form.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="signup-form-group">
              <label htmlFor="role">Account type</label>

              <select
                id="role"
                name="role"
                value={form.role}
                onChange={handleChange}
              >
                <option value="buyer">I am a Buyer</option>
                <option value="seller">I am a Seller</option>
              </select>

              <p className="role-help">
                Choose how you plan to use DirectMart.
              </p>

              {form.role === 'seller' && (
                <p className="role-help">
                  Sellers must allow location access and register
                  within 20 km of Bhimavaram.
                </p>
              )}
            </div>

            {/* Show phone number only for sellers */}
            {form.role === 'seller' && (
              <div className="signup-form-group">
                <label htmlFor="phone">
                  Mobile Number
                </label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="Enter your mobile number"
                  value={form.phone}
                  onChange={handleChange}
                  pattern="\+?[0-9]{10,15}"
                  title="Enter 10 to 15 digits, optionally starting with +"
                  required
                />

                <p className="role-help">
                  Customers can use this number to contact you
                  about your products.
                </p>
              </div>
            )}

            <button
              type="submit"
              className="signup-submit"
              disabled={loading}
            >
              {loading
                ? 'Creating account...'
                : 'Create account'}
            </button>

          </form>

          <div className="signup-divider">
            <span>Already have an account?</span>
          </div>

          <Link to="/login" className="login-link-button">
            Sign in to DirectMart
          </Link>

        </div>

        <p className="signup-footer">
          By joining DirectMart, you can discover products
          directly from local producers and sellers.
        </p>

      </div>
    </main>
  );
}
