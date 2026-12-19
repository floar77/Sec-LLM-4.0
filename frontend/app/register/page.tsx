'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, User, UserCircle } from 'lucide-react';
import { register } from '@/lib/api';
import { AuthShell } from '@/components/AuthShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }
    if (password.length < 6) {
      setError('密码长度至少为 6 位');
      return;
    }

    setIsLoading(true);
    try {
      const response = await register({
        username,
        password,
        email: email || undefined,
        full_name: fullName || undefined,
      });
      alert(response.message || '注册成功！验证邮件已发送到您的邮箱，请查收链接以激活账户。');
      router.push('/login');
    } catch (err: any) {
      setError(err.response?.data?.detail || '注册失败，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell title="创建账户" subtitle="加入团队，开始协同作战">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="username" className="mb-1.5 block text-sm text-slate-300">
            用户名 <span className="text-danger">*</span>
          </label>
          <Input
            id="username"
            icon={<User className="h-4 w-4" />}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="请输入用户名"
            autoComplete="username"
            required
          />
        </div>

        <div>
          <label htmlFor="fullName" className="mb-1.5 block text-sm text-slate-300">
            姓名
          </label>
          <Input
            id="fullName"
            icon={<UserCircle className="h-4 w-4" />}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="请输入姓名（选填）"
            autoComplete="name"
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm text-slate-300">
            邮箱 <span className="text-danger">*</span>
          </label>
          <Input
            id="email"
            icon={<Mail className="h-4 w-4" />}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="请输入邮箱"
            autoComplete="email"
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm text-slate-300">
            密码 <span className="text-danger">*</span>
          </label>
          <Input
            id="password"
            icon={<Lock className="h-4 w-4" />}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 6 位"
            autoComplete="new-password"
            minLength={6}
            required
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="rounded p-1 text-slate-400 hover:text-slate-200"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-1.5 block text-sm text-slate-300">
            确认密码 <span className="text-danger">*</span>
          </label>
          <Input
            id="confirmPassword"
            icon={<Lock className="h-4 w-4" />}
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="再次输入密码"
            autoComplete="new-password"
            required
          />
        </div>

        {error ? (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger-dim">
            {error}
          </div>
        ) : null}

        <Button type="submit" className="w-full" loading={isLoading}>
          立即注册
        </Button>

        <p className="text-center text-sm text-slate-400">
          已有账户？{' '}
          <a href="/login" className="text-accent hover:text-accent-dim">
            立即登录
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
