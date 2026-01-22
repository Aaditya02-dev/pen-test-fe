"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import Link from "next/link";
import Image from "next/image";

// Helper function to get CSRF token from cookies
function getCookie(name: string) {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift();
  return null;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async () => {
    setError("");
    try {
      // First, get CSRF token by hitting any safe endpoint or getting it from cookie
      // Django sets csrftoken cookie automatically
      let csrfToken = getCookie('csrftoken');
      
      // If no CSRF token, make a GET request to get one
      if (!csrfToken) {
        await axios.get(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/me/`,
          { withCredentials: true }
        ).catch(() => {
          // Ignore error, we just want to get the CSRF cookie set
        });
        csrfToken = getCookie('csrftoken');
      }
      
      console.log("CSRF Token:", csrfToken);

      // Prepare login data - backend expects email and password
      const loginData = { 
        email: email,
        password 
      };
      console.log("Sending login data:", { email, password: "***" });

      // Make the login request with CSRF token
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/login/`,
        loginData,
        { 
          withCredentials: true,
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken || '',
          }
        }
      );

      console.log("Login response:", response);
      
      if (response.data.status === "ok") {
        router.push("/dashboard");
      }
    } catch (err: any) {
      console.error("Login error:", err);
      console.error("Error response:", err.response?.data);
      console.error("Error status:", err.response?.status);
      
      if (err.response) {
        // Server responded with error
        const errorMessage = err.response.data?.error || 
                            err.response.data?.detail || 
                            err.response.data?.message || 
                            "Invalid email or password";
        setError(errorMessage);
      } else if (err.request) {
        // Request made but no response
        setError("Cannot connect to server. Please check if the backend is running.");
      } else {
        // Something else happened
        setError("An error occurred. Please try again.");
      }
    }
  };

  const handleRootUserLogin = () => {
    const clientId = "YOUR_CLIENT_ID";
    const redirectUri = "http://localhost:3000/auth/callback";
    const url =
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/o/authorize/` +
      `?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}`;
    window.location.href = url;
  };

  return (
    <>
      {/* Left Side - Login Form */}
      <div className="w-full lg:w-1/2 min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-indigo-50 to-purple-100 relative overflow-hidden p-4 md:p-8">
        {/* Decorative circles */}
        <div className="absolute top-10 right-20 w-32 h-32 md:w-64 md:h-64 bg-purple-200 rounded-full opacity-30 blur-3xl"></div>
        <div className="absolute bottom-20 left-10 w-48 h-48 md:w-80 md:h-80 bg-indigo-200 rounded-full opacity-20 blur-3xl"></div>
        <div className="absolute top-1/2 left-1/4 w-40 h-40 md:w-60 md:h-60 bg-purple-300 rounded-full opacity-10 blur-3xl"></div>
        
        <div className="bg-white w-full max-w-md mx-auto p-6 md:p-8 rounded-2xl shadow-xl relative z-10">
          {/* Logo and Brand */}
          <div className="flex items-center justify-start mb-5">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full mr-2"></div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              AIAPTT
            </h1>
          </div>

          {/* Welcome Text */}
          <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-800 mb-1">
              Welcome back!
            </h2>
            <p className="text-gray-500 text-xs">
              Welcome back! Please enter your details.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg mb-4 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-3">
            {/* Client ID Field */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                Client ID<span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                placeholder="helloexample@gmail.com"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-purple-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {/* User ID Field */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                User ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="hello@123"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-purple-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-purple-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span className="ml-2 text-sm text-gray-600">Remember for 30 days</span>
              </label>
              <Link href="#" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                Forgot password
              </Link>
            </div>

            {/* Login Button */}
            <button
              onClick={handleLogin}
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-2.5 rounded-lg text-sm font-medium shadow-lg shadow-indigo-500/30 transition-all duration-200"
            >
              Login
            </button>

            {/* Sign Up Link */}
            <div className="text-center text-xs text-gray-600">
              Don't have an account?{" "}
              <Link href="#" className="text-indigo-600 hover:text-indigo-700 font-medium">
                Sign Up
              </Link>
            </div>

            {/* Login Using Root User Button */}
            <button
              onClick={handleRootUserLogin}
              className="w-full border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 py-2.5 rounded-lg text-sm font-medium transition-all duration-200"
            >
              Login Using Root User
            </button>
          </div>
        </div>
      </div>

      {/* Right Side - Image */}
      <div className="hidden lg:flex w-1/2 min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 items-center justify-center relative overflow-hidden">
        {/* Background grid pattern */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxkZWZzPjxwYXR0ZXJuIGlkPSJncmlkIiB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiPjxwYXRoIGQ9Ik0gNDAgMCBMIDAgMCAwIDQwIiBmaWxsPSJub25lIiBzdHJva2U9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-20"></div>
        
        {/* Lock Image */}
        <div className="relative z-10 w-full h-full flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg h-auto">
            {/* Glowing effect behind image */}
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-400/20 to-blue-600/20 rounded-full blur-3xl animate-pulse"></div>
            
            {/* Actual lock image */}
            <div className="relative w-full h-full flex items-center justify-center">
              <Image
                src="/lock-security.png"
                alt="Cybersecurity Lock"
                width={500}
                height={500}
                className="object-contain drop-shadow-2xl max-h-[80vh]"
                priority
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
