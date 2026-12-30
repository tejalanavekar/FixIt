import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate , Link } from 'react-router-dom'
import SignInBugDemo from '../components/debugger/SignInBugDemo'
import fixitLogo from '../assets/fixit-logo.png'

export default function SignUpPage() {
    const navigate = useNavigate()
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [successMessage, setSuccessMessage] = useState('')

    //Email signup when user presses create account
    //preventDefault, to not refresh page after submission
    const handleEmailSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setIsLoading(true)
        setError('')

        // Create user account
        const { data, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: 
                { username: name }
            }
        })

        if (signUpError) {
            setError(signUpError.message)
            setIsLoading(false)
            return
        }

        // The profile row is created server-side on the first authenticated API
        // call (see backend auth middleware), using the username in metadata
        // above. The browser cannot write to `users`: row level security blocks it.

        if (data.session) {
            navigate('/home')
        } else {
            setSuccessMessage('Check your email and click the confirmation link!')
            setIsLoading(false)
        }
    }

    const handleGithubLogin = async () => {
        await supabase.auth.signInWithOAuth({
            provider: 'github',
            options: {
                redirectTo: `${window.location.origin}/home`
            }
        })

        }
    
    const handleGoogleLogin = async () => {
        await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/home`
            }
        })
    }

    return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-14 items-center">

        {/* Hero: logo, bug demo, pitch */}
        <div className="rise-in" style={{ ['--i' as string]: 0 }}>
          <div className="flex items-center gap-2 mb-6">
            <img src={fixitLogo} alt="" className="w-10 h-10 rounded-lg" />
            <span className="text-ink text-2xl font-semibold font-display">Fix<span style={{ color: '#7e14ff' }}>It</span></span>
          </div>

          <SignInBugDemo />

          <h1 className="text-ink text-[clamp(28px,3.4vw,40px)] font-extrabold tracking-tight mt-7 font-display">
            Every error is a bug you can catch.
          </h1>
          <p className="text-mute mt-3 max-w-[46ch]">
            Describe an error, get a small broken project built for you, and fix it yourself. When your fix
            catches the bug, you'll know it worked.
          </p>
        </div>

        {/* Card */}
        <div className="w-full max-w-md mx-auto lg:mx-0 bg-panel rounded-2xl p-7 border border-line rise-in" style={{ ['--i' as string]: 1 }}>

          <h2 className="text-ink text-2xl font-bold text-center mb-2 font-display">
            Create your Account
          </h2>
          <p className="text-mute text-center mb-4 text-base">
            Sign up to start learning
          </p>

          {/* Error */}
          {error && (
            <div className="bg-err/10 border border-err/20 text-err text-base p-4 rounded-lg mb-6">
              {error}
            </div>
          )}

          {successMessage && (
            <div className="bg-ok/10 border border-ok/20 text-ok text-sm p-3 rounded-lg mb-4">
              {successMessage}
            </div>
          )}

          {/* GitHub Button */}
          <button
          type="button"
          tabIndex={-1}
            onClick={handleGithubLogin}
            className="w-full flex items-center justify-center gap-2 bg-panel2 hover:bg-line text-ink py-2.5 rounded-lg mb-3 transition text-sm border border-line"
          >
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v 3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
            </svg>
            Continue with GitHub
          </button>

          {/* Google Button */}
          <button
          type="button"
          tabIndex={-1}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2 bg-panel2 hover:bg-line text-ink py-2.5 rounded-lg mb-3 transition text-sm border border-line"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#4285F4" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-line" />
            <span className="text-mute text-sm">OR </span>
            <div className="flex-1 h-px bg-line" />
          </div>

          {/* Form */}
          <form onSubmit={handleEmailSignUp} className="space-y-3">
            <div>
              <label className="text-ink text-base mb-2 block font-medium">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-panel2 border border-line text-ink placeholder-mute rounded-lg px-5 py-1.5 focus:outline-none focus:border-accent text-base"
                required
              />
            </div>

            <div>
              <label className="text-ink text-base mb-2 block font-medium">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-panel2 border border-line text-ink placeholder-mute rounded-lg px-5 py-1.5 focus:outline-none focus:border-accent text-base"
                required
              />
            </div>

            <div>
              <div className="flex justify-between mb-2">
                <label className="text-ink text-base font-medium">Password</label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-panel2 border border-line text-ink placeholder-mute rounded-lg px-5 py-1.5 focus:outline-none focus:border-accent text-base"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-mute text-base"
                >
                  {showPassword ? '🙈' : '👁'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-accent hover:brightness-110 disabled:opacity-50 text-white py-2.5 rounded-lg font-semibold transition flex items-center justify-center gap-2 text-md"
            >
              {isLoading ? 'Creating Account...' : 'Create Account →'}
            </button>
          </form>

          <p className="text-mute text-center text-base mt-8">
            Already have an account?{' '}
            <Link to="/signin" className="text-accent font-semibold hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}