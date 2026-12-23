import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, Leaf } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import Button from '../../components/UI/Button';
import banner from '../../assets/nutrition-banner.jpg';

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const { register, handleSubmit, setError, formState: { errors } } = useForm();

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  async function onSubmit(data) {
    setLoading(true);
    try {
      await login(data);
    } catch (error) {
      const { status, data: response } = error.response ?? {};
      let message = 'Unable to sign in. Please try again.';

      if (status === 429) {
        message = 'Too many sign-in attempts. Please try again in 15 minutes.';
      } else if (status >= 400 && status < 500 && typeof response?.message === 'string') {
        message = response.message;
      }

      setError('root.login', { message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-layout">
      <div className="auth-photo" style={{ backgroundImage: 'url("' + banner + '")' }} aria-hidden="true" />
      <div className="auth-content">
        <div className="auth-form">
          <div className="workspace-brand auth-brand"><span className="brand-symbol"><Leaf size={22} /></span>NutriFit</div>
          <h1>Welcome back.</h1>
          <p className="mt-3 text-gray-600">Sign in to your NutriFit account.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-5" noValidate>
            <div>
              <label className="auth-label" htmlFor="login-email">Email address</label>
              <input id="login-email" className="auth-input" type="email" autoComplete="email"
                placeholder="you@example.com" aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                {...register('email', {
                  required: 'Email is required',
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' }
                })} />
              {errors.email && <p id="login-email-error" className="auth-error" role="alert">{errors.email.message}</p>}
            </div>
            <div>
              <label className="auth-label" htmlFor="login-password">Password</label>
              <div className="relative">
                <input id="login-password" className="auth-input pr-12" type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password" placeholder="Enter your password" aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'login-password-error' : undefined}
                  {...register('password', { required: 'Password is required' })} />
                <button type="button" className="auth-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(value => !value)}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p id="login-password-error" className="auth-error" role="alert">{errors.password.message}</p>}
            </div>
            <Button type="submit" size="lg" disabled={loading} aria-busy={loading} className="mt-1 w-full">
              Sign in
            </Button>
            <p className="auth-error mt-0 min-h-5" role="alert">{errors.root?.login?.message}</p>
          </form>

          <p className="mt-2 text-sm text-gray-600">
            New to NutriFit? <Link to="/register" className="font-semibold text-green-800 hover:underline">Create an account</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
