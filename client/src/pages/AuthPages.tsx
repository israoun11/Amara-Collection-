import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/context/Auth';
import { Button, errMsg, Field, Input } from '@/components/ui';

const loginSchema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') });
const registerSchema = z.object({
  firstName: z.string().trim().min(1, 'Required'), lastName: z.string().trim().min(1, 'Required'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
});

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null);

export function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const next = safeNext(sp.get('next'));
  if (user) return <Navigate to={next ?? (user.role === 'admin' ? '/admin' : '/account')} replace />;
  const submit = handleSubmit(async (v) => {
    setError('');
    try { const u = await login(v.email, v.password); nav(next ?? (u.role === 'admin' ? '/admin' : '/account'), { replace: true }); } catch (e) { setError(errMsg(e)); }
  });
  return (
    <div className="container-x max-w-md py-16 md:py-28">
      <h1 className="text-4xl">Sign in</h1>
      <form onSubmit={submit} noValidate className="mt-10 space-y-6">
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...register('email')} /></Field>
        <Field label="Password" error={errors.password?.message}><Input type="password" autoComplete="current-password" {...register('password')} /></Field>
        {error && <p role="alert" className="text-sm text-accent">{error}</p>}
        <Button type="submit" full disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      <p className="mt-8 text-sm text-muted">New to AMARA? <Link className="underline hover:text-accent" to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>
    </div>
  );
}

export function Register() {
  const { user, register: signUp } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });
  const next = safeNext(sp.get('next'));
  if (user) return <Navigate to={next ?? '/account'} replace />;
  const submit = handleSubmit(async (v) => {
    setError('');
    try { await signUp(v); nav(next ?? '/account', { replace: true }); } catch (e) { setError(errMsg(e)); }
  });
  return (
    <div className="container-x max-w-md py-16 md:py-28">
      <h1 className="text-4xl">Create an account</h1>
      <form onSubmit={submit} noValidate className="mt-10 space-y-6">
        <div className="grid grid-cols-2 gap-5">
          <Field label="First name" error={errors.firstName?.message}><Input autoComplete="given-name" {...register('firstName')} /></Field>
          <Field label="Last name" error={errors.lastName?.message}><Input autoComplete="family-name" {...register('lastName')} /></Field>
        </div>
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...register('email')} /></Field>
        <Field label="Password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number."><Input type="password" autoComplete="new-password" {...register('password')} /></Field>
        {error && <p role="alert" className="text-sm text-accent">{error}</p>}
        <Button type="submit" full disabled={isSubmitting}>{isSubmitting ? 'Creating…' : 'Create account'}</Button>
      </form>
      <p className="mt-8 text-sm text-muted">Already registered? <Link className="underline hover:text-accent" to="/login">Sign in</Link></p>
    </div>
  );
}
