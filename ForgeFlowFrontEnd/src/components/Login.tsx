import React, { useState } from 'react';
import axios from 'axios';
import api from '../api/api';
import { loginUser, type LoginResponse } from '../api/authApi';
import { ForgeFlowMark } from './brand/ForgeFlowMark';

interface LoginProps {
    onLogin: (token: string, refreshToken: string) => void;
    onCancel?: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin, onCancel }) => {
    const [isSignup, setIsSignup] = useState(false); // Controls whether to show Login or Signup
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState(''); // Extra field needed for registration
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState(''); // New state for password confirmation
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setSuccess(null);

        // Client-side validation: Stop execution immediately if passwords mismatch
        if (isSignup && password !== confirmPassword) {
            setError('Passwords do not match! Please re-enter your password.');
            return;
        }

        setIsLoading(true);
        // Determine backend path based on mode
        // Construct the payload data object
        const payload = isSignup
            ? { username, email, first_name: firstName, last_name: lastName, password, confirm_password: confirmPassword}
            : { username, password};

        try {
            if (isSignup) {
                await api.post('auth/register/', payload);
                setSuccess('Account created successfully! You can now log in.');
                setIsSignup(false); // Flip UI back to login mode automatically
                setPassword('');    // Clear password field for security
                setConfirmPassword(''); // Reset input
            } else {
                const loginResponse: LoginResponse = await loginUser(username, password);
                onLogin(loginResponse.access, loginResponse.refresh);
            }
        } catch (err: unknown) {
            const errorMsg = axios.isAxiosError<{ detail?: string }>(err)
                ? err.response?.data?.detail || 'An error occurred. Please try again.'
                : 'An error occurred. Please try again.';
            setError(errorMsg);
        } finally {
            setIsLoading(false);
        }
    };
    return (
        <div style={{ minHeight: '100vh', background: '#f0f2f5', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px' }}>
            <form onSubmit={handleSubmit} style={{ background: '#fff', padding: 'clamp(24px, 5vw, 40px)', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', display: 'flex', flexDirection: 'column', gap: '15px', width: '100%', maxWidth: '380px' }}>
                {onCancel && (
                    <button type="button" onClick={onCancel} style={{ justifySelf: 'start', padding: '0', border: 'none', background: 'none', color: '#6b7280', fontSize: '13px', cursor: 'pointer', textAlign: 'left' }}>
                        {'<- Back'}
                    </button>
                )}
                {!onCancel && !isSignup && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '4px' }}>
                        <ForgeFlowMark size={64} />
                    </div>
                )}
                <h2 style={{ textAlign: 'center', margin: '0' }}>{isSignup ? 'Create Account' : onCancel ? 'Add another account' : 'ForgeFlow Sign In'}</h2> {/* Display Sign up or Login based on mode */}
                <p style={{ textAlign: 'center', color: '#6b7280', fontSize: '14px', margin: '0' }}>{isSignup ? 'Welcome! Please fill in the details to create your account.' : onCancel ? 'Sign in with a different account. Your current session stays signed in.' : 'Welcome back! Please enter your credentials to log in.'}</p>
                {error && <div style={{ color: '#dc3545', fontSize: '14px', textAlign: 'center' }}>{error}</div>}
                {success && <div style={{ color: '#28a745', fontSize: '14px', textAlign: 'center' }}>{success}</div>}

                <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} required disabled={isLoading} />

                {/* Render Email input field only during signup mode */}
                {isSignup && (
                    <>
                        <input type="text" placeholder="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} disabled={isLoading} />
                        <input type="text" placeholder="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} disabled={isLoading} />
                        <input type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} required disabled={isLoading} />
                    </>
                )}

                <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} required disabled={isLoading} />

                {isSignup && (
                    <input type="password" placeholder="Confirm Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} style={{ padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }} required disabled={isLoading} />
                )}

                <button type="submit" style={{ padding: '10px', background: isLoading ? '#6c757d' : '#007bff', color: '#fff', border: 'none', borderRadius: '4px', cursor: isLoading ? 'not-allowed' : 'pointer', fontWeight: 'bold' }} disabled={isLoading}>
                    {isLoading ? 'Processing...' : isSignup ? 'Sign Up' : 'Log In'}
                </button>

                <p style={{ textAlign: 'center', fontSize: '14px', margin: '10px 0 0 0' }}>
                    {isSignup ? 'Already have an account?' : 'Need an account?'} {' '}
                    <span onClick={() => {setIsSignup(!isSignup); setError(null); setConfirmPassword(''); setFirstName(''); setLastName(''); }} style={{ color: '#007bff', cursor: 'pointer', textDecoration: 'underline' }}>
                        {isSignup ? 'Log In here' : 'Sign Up here'}
                    </span>
                </p>
            </form>
        </div>
    );
};
