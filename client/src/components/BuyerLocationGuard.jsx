
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const SERVICE_AREA = {
  latitude: 16.54078,
  longitude: 81.52322,
  radiusInMeters: 20000,
};

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function BuyerLocationGuard({ children }) {
  const { user } = useAuth();

  const [status, setStatus] = useState('checking');
  const [message, setMessage] = useState('');

  const checkLocation = useCallback(() => {
    // Sellers, admins and logged-out visitors are not restricted here.
    if (!user || user.role !== 'buyer') {
      setStatus('allowed');
      return;
    }

    if (!navigator.geolocation) {
      setMessage('Your browser does not support location detection.');
      setStatus('error');
      return;
    }

    setStatus('checking');
    setMessage('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;

        const distance = calculateDistance(
          SERVICE_AREA.latitude,
          SERVICE_AREA.longitude,
          latitude,
          longitude
        );

        if (distance <= SERVICE_AREA.radiusInMeters) {
          setStatus('allowed');
        } else {
          setMessage(
            'Sorry! DirectMart currently delivers only within a 20 km radius of Bhimavaram, Andhra Pradesh.'
          );
          setStatus('blocked');
        }
      },
      (error) => {
        if (error.code === 1) {
          setMessage(
            'Location permission is required to access DirectMart shopping. Please allow location access in your browser settings.'
          );
        } else if (error.code === 2) {
          setMessage('Your location could not be detected. Please try again.');
        } else {
          setMessage('Location detection timed out. Please try again.');
        }

        setStatus('error');
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }, [user]);

  useEffect(() => {
    checkLocation();
  }, [checkLocation]);

  if (!user || user.role !== 'buyer') {
    return children;
  }

  if (status === 'checking') {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h2>Checking your location...</h2>
          <p>Please allow location access to continue to DirectMart.</p>
        </div>
      </div>
    );
  }

  if (status === 'blocked' || status === 'error') {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.icon}>📍</div>

          <h1 style={styles.heading}>
            {status === 'blocked'
              ? 'DirectMart is not available in your location'
              : 'Unable to verify your location'}
          </h1>

          <p style={styles.message}>{message}</p>

          <button onClick={checkLocation} style={styles.button}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return children;
}

const styles = {
  container: {
    minHeight: '80vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    background: '#f7f9f7',
  },
  card: {
    width: '100%',
    maxWidth: '480px',
    padding: '35px 25px',
    textAlign: 'center',
    background: '#fff',
    borderRadius: '14px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
  },
  icon: {
    fontSize: '50px',
    marginBottom: '15px',
  },
  heading: {
    color: '#263b2b',
    fontSize: '23px',
    marginBottom: '15px',
  },
  message: {
    color: '#555',
    lineHeight: 1.6,
    marginBottom: '25px',
  },
  button: {
    background: '#2f8f46',
    color: '#fff',
    border: 'none',
    borderRadius: '7px',
    padding: '12px 25px',
    fontSize: '16px',
    cursor: 'pointer',
  },
};
