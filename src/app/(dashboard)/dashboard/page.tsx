"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AuthService } from "@/services/auth.service";

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [selectedPeriod, setSelectedPeriod] = useState("Yearly");
  const [selectedApplication, setSelectedApplication] = useState("all");

  // Application data sets
  const applicationData: { [key: string]: { stats: { open: number; fixed: number; critical: number }; scanData: { year: string; value: number }[]; vulnerabilityData: { year: string; value: number }[]; pentestOutput: number; criticalVuln: number; vulnScore: number } } = {
    all: {
      stats: { open: 120, fixed: 226, critical: 562 },
      scanData: [
        { year: "0", value: 10 },
        { year: "2017", value: 15 },
        { year: "2018", value: 45 },
        { year: "2019", value: 65 },
        { year: "2020", value: 20 },
        { year: "2021", value: 30 },
        { year: "2022", value: 55 },
        { year: "2023", value: 95 },
      ],
      vulnerabilityData: [
        { year: "0", value: 5 },
        { year: "2017", value: 10 },
        { year: "2018", value: 35 },
        { year: "2019", value: 70 },
        { year: "2020", value: 45 },
        { year: "2021", value: 15 },
        { year: "2022", value: 55 },
        { year: "2023", value: 85 },
      ],
      pentestOutput: 15,
      criticalVuln: 4,
      vulnScore: 84,
    },
    app1: {
      stats: { open: 45, fixed: 89, critical: 156 },
      scanData: [
        { year: "0", value: 8 },
        { year: "2017", value: 20 },
        { year: "2018", value: 40 },
        { year: "2019", value: 55 },
        { year: "2020", value: 35 },
        { year: "2021", value: 45 },
        { year: "2022", value: 60 },
        { year: "2023", value: 80 },
      ],
      vulnerabilityData: [
        { year: "0", value: 3 },
        { year: "2017", value: 15 },
        { year: "2018", value: 25 },
        { year: "2019", value: 50 },
        { year: "2020", value: 30 },
        { year: "2021", value: 20 },
        { year: "2022", value: 40 },
        { year: "2023", value: 65 },
      ],
      pentestOutput: 12,
      criticalVuln: 3,
      vulnScore: 78,
    },
    app2: {
      stats: { open: 78, fixed: 134, critical: 289 },
      scanData: [
        { year: "0", value: 12 },
        { year: "2017", value: 18 },
        { year: "2018", value: 50 },
        { year: "2019", value: 70 },
        { year: "2020", value: 25 },
        { year: "2021", value: 35 },
        { year: "2022", value: 65 },
        { year: "2023", value: 92 },
      ],
      vulnerabilityData: [
        { year: "0", value: 7 },
        { year: "2017", value: 12 },
        { year: "2018", value: 40 },
        { year: "2019", value: 75 },
        { year: "2020", value: 50 },
        { year: "2021", value: 18 },
        { year: "2022", value: 60 },
        { year: "2023", value: 88 },
      ],
      pentestOutput: 18,
      criticalVuln: 5,
      vulnScore: 88,
    },
    app3: {
      stats: { open: 32, fixed: 67, critical: 98 },
      scanData: [
        { year: "0", value: 5 },
        { year: "2017", value: 12 },
        { year: "2018", value: 30 },
        { year: "2019", value: 45 },
        { year: "2020", value: 15 },
        { year: "2021", value: 25 },
        { year: "2022", value: 40 },
        { year: "2023", value: 70 },
      ],
      vulnerabilityData: [
        { year: "0", value: 2 },
        { year: "2017", value: 8 },
        { year: "2018", value: 20 },
        { year: "2019", value: 40 },
        { year: "2020", value: 25 },
        { year: "2021", value: 10 },
        { year: "2022", value: 35 },
        { year: "2023", value: 60 },
      ],
      pentestOutput: 9,
      criticalVuln: 2,
      vulnScore: 72,
    },
    app4: {
      stats: { open: 92, fixed: 178, critical: 401 },
      scanData: [
        { year: "0", value: 15 },
        { year: "2017", value: 22 },
        { year: "2018", value: 55 },
        { year: "2019", value: 80 },
        { year: "2020", value: 40 },
        { year: "2021", value: 50 },
        { year: "2022", value: 70 },
        { year: "2023", value: 98 },
      ],
      vulnerabilityData: [
        { year: "0", value: 10 },
        { year: "2017", value: 18 },
        { year: "2018", value: 45 },
        { year: "2019", value: 85 },
        { year: "2020", value: 55 },
        { year: "2021", value: 25 },
        { year: "2022", value: 65 },
        { year: "2023", value: 92 },
      ],
      pentestOutput: 21,
      criticalVuln: 6,
      vulnScore: 91,
    },
    app5: {
      stats: { open: 56, fixed: 102, critical: 234 },
      scanData: [
        { year: "0", value: 7 },
        { year: "2017", value: 16 },
        { year: "2018", value: 42 },
        { year: "2019", value: 60 },
        { year: "2020", value: 28 },
        { year: "2021", value: 38 },
        { year: "2022", value: 58 },
        { year: "2023", value: 85 },
      ],
      vulnerabilityData: [
        { year: "0", value: 4 },
        { year: "2017", value: 11 },
        { year: "2018", value: 30 },
        { year: "2019", value: 65 },
        { year: "2020", value: 40 },
        { year: "2021", value: 12 },
        { year: "2022", value: 50 },
        { year: "2023", value: 78 },
      ],
      pentestOutput: 14,
      criticalVuln: 4,
      vulnScore: 82,
    },
  };

  const currentData = applicationData[selectedApplication];
  const scanData = currentData.scanData;
  const vulnerabilityData = currentData.vulnerabilityData;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/logout/`, {
      method: "POST",
      credentials: "include",
    });
    // Use replace() instead of href to prevent back button navigation
    // This replaces the current history entry instead of adding a new one
    window.location.replace("/login");
  };

  return (
    <div className="page-padding">
      {/* Header */}
      <div className="page-header">
        <h1 className="text-page-title">Home</h1>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 w-full sm:w-auto">
          {/* Search Bar */}
          <div className="relative w-full sm:w-auto">
            <input
              type="text"
              placeholder="Search..."
              className="w-full sm:w-64 md:w-72 lg:w-80 px-3 md:px-4 py-2 pl-3 md:pl-4 pr-10 rounded-full bg-indigo-100 text-sm md:text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-5 h-5 absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
          </div>

          {/* User Profile */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-2 md:gap-3 bg-white px-3 md:px-4 py-2 rounded-full shadow hover:shadow-md transition-shadow"
            >
              <div className="w-7 h-7 md:w-8 md:h-8 bg-gradient-to-br from-pink-400 to-orange-400 rounded-full flex items-center justify-center text-white font-semibold text-xs md:text-sm">
                {user?.first_name?.[0] || 'U'}{user?.last_name?.[0] || 'U'}
              </div>
              <span className="text-xs md:text-sm font-medium text-gray-700 hidden sm:inline">
                {user?.first_name && user?.last_name ? `${user.first_name} ${user.last_name}` : 'User'}
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className={`w-4 h-4 text-gray-500 transition-transform ${showDropdown ? "rotate-180" : ""}`}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {showDropdown && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
                <button
                  onClick={() => {
                    router.push("/profile");
                    setShowDropdown(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-purple-50 flex items-center gap-2 transition-colors"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-4 h-4"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                  </svg>
                  Profile
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-4 h-4"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                  </svg>
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-4 md:mb-5">
        {/* Card 1 - Total Applications */}
        <div className="card p-3 md:p-4">
          <div className="flex items-start gap-2">
            <div className="w-10 h-10 md:w-11 md:h-11 bg-gradient-to-br from-green-400 to-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5 md:w-6 md:h-6 text-white"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-lg md:text-xl lg:text-2xl font-bold text-gray-800">1520</p>
              <p className="text-[10px] md:text-xs text-gray-600">Total Applications</p>
            </div>
          </div>
        </div>

        {/* Card 2 - Total Vulnerabilities */}
        <div className="card p-3 md:p-4">
          <div className="flex items-start gap-2">
            <div className="w-10 h-10 md:w-11 md:h-11 bg-gradient-to-br from-green-400 to-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6 text-white"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-lg md:text-xl lg:text-2xl font-bold text-gray-800">357</p>
              <p className="text-[10px] md:text-xs text-gray-600">Total Vulnerabilities</p>
            </div>
          </div>
        </div>

        {/* Card 3 - Validated as Exploitable */}
        <div className="card p-3 md:p-4">
          <div className="flex items-start gap-2">
            <div className="w-10 h-10 md:w-11 md:h-11 bg-gradient-to-br from-green-400 to-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5 md:w-6 md:h-6 text-white"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-lg md:text-xl lg:text-2xl font-bold text-gray-800">65</p>
              <p className="text-[10px] md:text-xs text-gray-600">Validated as Exploitable</p>
            </div>
          </div>
        </div>

        {/* Card 4 - Validated as Not Exploitable */}
        <div className="card p-3 md:p-4">
          <div className="flex items-start gap-2">
            <div className="w-10 h-10 md:w-11 md:h-11 bg-gradient-to-br from-green-400 to-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5 md:w-6 md:h-6 text-white"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-lg md:text-xl lg:text-2xl font-bold text-gray-800">128</p>
              <p className="text-[10px] md:text-xs text-gray-600">Validated as Not Exploitable</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="card mb-4 md:mb-6">
        <div className="card-padding border-b border-purple-100">
          <h2 className="text-card-title">Recent Activity</h2>
        </div>
        <div className="responsive-table-container">
          <table className="responsive-table">
            <thead>
              <tr className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
                <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold">Investigation ID</th>
                <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold">Vulnerability Name</th>
                <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold">Application Name</th>
                <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold">Summary</th>
                <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-purple-50 bg-purple-50/30 hover:bg-purple-50/50 transition-colors">
                <td className="px-4 py-3 text-xs text-gray-700">INV-230162</td>
                <td className="px-4 py-3 text-xs text-gray-700">EC2 Metadata Service Exposure</td>
                <td className="px-4 py-3 text-xs text-gray-700">TestMate</td>
                <td className="px-4 py-3 text-xs text-gray-700">EC2 Instance Targeted by DNS Rebinding Attack</td>
                <td className="px-4 py-3">
                  <button className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-full transition-all">
                    edit application
                  </button>
                </td>
              </tr>
              <tr className="border-b border-purple-50 bg-white hover:bg-purple-50/50 transition-colors">
                <td className="px-4 py-3 text-xs text-gray-700">INV-230163</td>
                <td className="px-4 py-3 text-xs text-gray-700">Cloud Instance Metadata Leakage</td>
                <td className="px-4 py-3 text-xs text-gray-700">QualifyOne</td>
                <td className="px-4 py-3 text-xs text-gray-700">Server-Side Request Forgery (SSRF)</td>
                <td className="px-4 py-3">
                  <button className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-full transition-all">
                    Trigger application
                  </button>
                </td>
              </tr>
              <tr className="border-b border-purple-50 bg-purple-50/30 hover:bg-purple-50/50 transition-colors">
                <td className="px-4 py-3 text-xs text-gray-700">INV-230164</td>
                <td className="px-4 py-3 text-xs text-gray-700">Improper IAM Role Assignment</td>
                <td className="px-4 py-3 text-xs text-gray-700">TestFlow</td>
                <td className="px-4 py-3 text-xs text-gray-700">Cross-Site Request Forgery (CSRF)</td>
                <td className="px-4 py-3">
                  <button className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-full transition-all">
                    Trigger application
                  </button>
                </td>
              </tr>
              <tr className="border-b border-purple-50 bg-white hover:bg-purple-50/50 transition-colors">
                <td className="px-4 py-3 text-xs text-gray-700">INV-230165</td>
                <td className="px-4 py-3 text-xs text-gray-700">Insecure Security Group Configuration</td>
                <td className="px-4 py-3 text-xs text-gray-700">BugZee</td>
                <td className="px-4 py-3 text-xs text-gray-700">Cross-Origin Resource Sharing (CORS) Misconfiguration</td>
                <td className="px-4 py-3">
                  <button className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-full transition-all">
                    edit application
                  </button>
                </td>
              </tr>
              <tr className="border-b border-purple-50 bg-purple-50/30 hover:bg-purple-50/50 transition-colors">
                <td className="px-4 py-3 text-xs text-gray-700">INV-230166</td>
                <td className="px-4 py-3 text-xs text-gray-700">Publicly Accessible Cloud Resource</td>
                <td className="px-4 py-3 text-xs text-gray-700">VerifyX</td>
                <td className="px-4 py-3 text-xs text-gray-700">Host Header Injection</td>
                <td className="px-4 py-3">
                  <button className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded-full transition-all">
                    edit application
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
        {/* Total Scan Chart */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-purple-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Total Scan</h3>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-1 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option>Yearly</option>
              <option>Monthly</option>
              <option>Weekly</option>
            </select>
          </div>
          <div className="relative h-64">
            <svg className="w-full h-full" viewBox="0 0 600 250">
              {/* Grid lines */}
              {[0, 25, 50, 75, 100].map((val) => (
                <line
                  key={val}
                  x1="50"
                  y1={200 - val * 1.5}
                  x2="580"
                  y2={200 - val * 1.5}
                  stroke="#f0f0f0"
                  strokeWidth="1"
                />
              ))}
              {/* Y-axis labels */}
              {[0, 10, 50, 90, 100].map((val, i) => (
                <text key={val} x="20" y={210 - i * 50} fontSize="12" fill="#999">
                  {val}
                </text>
              ))}
              {/* Area fill */}
              <path
                d={`M 70 ${200 - scanData[0].value * 1.5} ${scanData
                  .map((d, i) => `L ${70 + i * 70} ${200 - d.value * 1.5}`)
                  .join(" ")} L ${70 + (scanData.length - 1) * 70} 200 L 70 200 Z`}
                fill="url(#gradient1)"
                opacity="0.3"
              />
              {/* Line */}
              <path
                d={`M 70 ${200 - scanData[0].value * 1.5} ${scanData
                  .map((d, i) => `L ${70 + i * 70} ${200 - d.value * 1.5}`)
                  .join(" ")}`}
                fill="none"
                stroke="#6366f1"
                strokeWidth="3"
              />
              {/* Points */}
              {scanData.map((d, i) => (
                <circle
                  key={i}
                  cx={70 + i * 70}
                  cy={200 - d.value * 1.5}
                  r="4"
                  fill="#6366f1"
                />
              ))}
              {/* X-axis labels */}
              {scanData.map((d, i) => (
                <text key={i} x={60 + i * 70} y="230" fontSize="11" fill="#999">
                  {d.year}
                </text>
              ))}
              <defs>
                <linearGradient id="gradient1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.1" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <p className="text-center text-sm text-gray-500 mt-4">Chart 1</p>
        </div>

        {/* Total Vulnerabilities Chart */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-purple-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">Total Vulnerabilities</h3>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-1 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option>Yearly</option>
              <option>Monthly</option>
              <option>Weekly</option>
            </select>
          </div>
          <div className="relative h-64">
            <svg className="w-full h-full" viewBox="0 0 600 250">
              {/* Grid lines */}
              {[0, 25, 50, 75, 100].map((val) => (
                <line
                  key={val}
                  x1="50"
                  y1={200 - val * 1.5}
                  x2="580"
                  y2={200 - val * 1.5}
                  stroke="#f0f0f0"
                  strokeWidth="1"
                />
              ))}
              {/* Y-axis labels */}
              {[0, 10, 50, 90, 100].map((val, i) => (
                <text key={val} x="20" y={210 - i * 50} fontSize="12" fill="#999">
                  {val}
                </text>
              ))}
              {/* Area fill */}
              <path
                d={`M 70 ${200 - vulnerabilityData[0].value * 1.5} ${vulnerabilityData
                  .map((d, i) => `L ${70 + i * 70} ${200 - d.value * 1.5}`)
                  .join(" ")} L ${70 + (vulnerabilityData.length - 1) * 70} 200 L 70 200 Z`}
                fill="url(#gradient2)"
                opacity="0.3"
              />
              {/* Line */}
              <path
                d={`M 70 ${200 - vulnerabilityData[0].value * 1.5} ${vulnerabilityData
                  .map((d, i) => `L ${70 + i * 70} ${200 - d.value * 1.5}`)
                  .join(" ")}`}
                fill="none"
                stroke="#6366f1"
                strokeWidth="3"
              />
              {/* Points */}
              {vulnerabilityData.map((d, i) => (
                <circle
                  key={i}
                  cx={70 + i * 70}
                  cy={200 - d.value * 1.5}
                  r="4"
                  fill="#6366f1"
                />
              ))}
              {/* X-axis labels */}
              {vulnerabilityData.map((d, i) => (
                <text key={i} x={60 + i * 70} y="230" fontSize="11" fill="#999">
                  {d.year}
                </text>
              ))}
              <defs>
                <linearGradient id="gradient2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.1" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <p className="text-center text-sm text-gray-500 mt-4">Chart 2</p>
        </div>
      </div>

      {/* Bottom Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Pentest Output */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-purple-100">
          <h3 className="text-sm font-semibold text-gray-800 mb-2">Pentest Output</h3>
          <div className="flex items-end gap-2 mb-1">
            <span className="text-3xl font-bold text-gray-800">{currentData.pentestOutput}%</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className="w-5 h-5 text-green-500 mb-1"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
            </svg>
          </div>
          <p className="text-sm text-gray-600 mb-4">Increase compared to last week</p>
          <a href="#" className="text-sm text-gray-700 hover:text-indigo-600 flex items-center gap-1">
            Pentest report
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>

        {/* Critical Vulnerability */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-purple-100">
          <h3 className="text-sm font-semibold text-gray-800 mb-2">Critical Vulnerability</h3>
          <div className="mb-2">
            <span className="text-3xl font-bold text-gray-800">{currentData.criticalVuln}%</span>
          </div>
          <p className="text-sm text-gray-600 mb-4">You closed {100 - currentData.criticalVuln} out of 100 scans</p>
          <a href="#" className="text-sm text-gray-700 hover:text-indigo-600 flex items-center gap-1">
            All scans
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>

        {/* Vulnerability Score */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-purple-100">
          <h3 className="text-sm font-semibold text-gray-800 mb-2">Vulnerability Score</h3>
          <div className="flex items-center justify-center mb-2">
            <div className="relative w-24 h-24">
              <svg className="w-24 h-24 transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  stroke="#e5e7eb"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  stroke="url(#circleGradient)"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${(currentData.vulnScore / 100) * 264} 264`}
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="circleGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold text-gray-800">{currentData.vulnScore}%</span>
              </div>
            </div>
          </div>
          <a href="#" className="text-sm text-gray-700 hover:text-indigo-600 flex items-center justify-center gap-1">
            All Vulnerability
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  );
}