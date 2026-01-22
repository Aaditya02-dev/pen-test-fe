"use client";
import { useState, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AuthService } from "@/services/auth.service";

interface Application {
  id: number;
  name: string;
  configuration: string;
  startDate: string;
  status: "Enabled" | "Disabled";
  scanned?: boolean;
  scanOnDemand?: boolean;
  scanUrl?: string;
}

function ConfigurationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [applications, setApplications] = useState<Application[]>([
    { id: 1, name: "Customer Portal (Prod)", configuration: "DWSG - Full Authenticated Scan", startDate: "Aug 1, 2025", status: "Enabled", scanned: false, scanOnDemand: false },
    { id: 2, name: "Admin Dashboard", configuration: "DWSG - High Risk Only", startDate: "Aug 10, 2025", status: "Enabled", scanned: false, scanOnDemand: false },
    { id: 3, name: "Marketing Website", configuration: "DWSG - Light Crawl Scan", startDate: "Aug 15, 2025", status: "Enabled", scanned: false, scanOnDemand: false },
    { id: 4, name: "HRMS Portal", configuration: "DWSG - Deep Scan", startDate: "Aug 20, 2025", status: "Disabled", scanned: false, scanOnDemand: false },
    { id: 5, name: "Partner Portal", configuration: "DWSG - OWASP Top 10", startDate: "Aug 22, 2025", status: "Enabled", scanned: false, scanOnDemand: false },
  ]);

  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [filterStatus, setFilterStatus] = useState<"all" | "Enabled" | "Disabled">("all");
  const fileInputRefs = useRef<{ [key: number]: HTMLInputElement | null }>({});
  const [scanUrls, setScanUrls] = useState<{ [key: number]: string }>({});
  const [urlErrors, setUrlErrors] = useState<{ [key: number]: string }>({});
  const [scanningAppId, setScanningAppId] = useState<number | null>(null);

  // Function to get CSRF token from cookies
  const getCsrfToken = () => {
    const name = 'csrftoken';
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        if (cookie.substring(0, name.length + 1) === (name + '=')) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  };

  // Check if returning from scan page
  useEffect(() => {
    const scannedAppId = searchParams.get('scanned');
    if (scannedAppId) {
      setApplications(apps => apps.map(app => 
        app.id === parseInt(scannedAppId) 
          ? { ...app, scanned: true, scanOnDemand: false } 
          : app
      ));
    }
  }, [searchParams]);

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
    window.location.href = "/login";
  };

  const handleToggleStatus = (id: number) => {
    setApplications(applications.map(app =>
      app.id === id ? { ...app, status: app.status === "Enabled" ? "Disabled" : "Enabled" } : app
    ));
  };

  const handleFileUpload = async (id: number, file: File | null) => {
    console.log('handleFileUpload called with:', { id, file: file?.name });
    
    if (!file) {
      console.log('No file selected');
      return;
    }

    const validExtensions = ['.log', '.json', '.txt'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validExtensions.includes(fileExtension)) {
      alert("Please select a valid file (.log, .json, or .txt)");
      return;
    }

    console.log('Uploading file:', file.name, 'for appId:', id);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('appId', id.toString());

      console.log('Sending to:', `${process.env.NEXT_PUBLIC_API_BASE_URL}/upload/`);

      const csrfToken = getCsrfToken();
      console.log('CSRF Token:', csrfToken);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/upload/`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-CSRFToken': csrfToken || '',
        },
        body: formData,
      });

      console.log('Response status:', response.status);

      // Reset file input to allow re-uploading the same file
      if (fileInputRefs.current[id]) {
        fileInputRefs.current[id]!.value = '';
      }

      if (response.ok) {
        const result = await response.json();
        console.log('Upload successful:', result);
        
        // Mark application as scanned
        setApplications(apps => apps.map(app => 
          app.id === id ? { ...app, scanned: true } : app
        ));
        
        // Navigate to scan page to show results
        const app = applications.find(a => a.id === id);
        router.push(`/scan?appId=${id}&appName=${encodeURIComponent(app?.name || '')}&fileName=${encodeURIComponent(file.name)}`);
      } else {
        const error = await response.json().catch(() => ({ message: 'Unknown error' }));
        console.error('Upload failed:', error);
        alert(`Upload failed: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload file. Please check console for details.');
    }
  };

  const handleScanOnDemand = (id: number) => {
    // Clear localStorage for this app to enable fresh scan
    localStorage.removeItem(`scanResults_${id}`);
    
    // Reset the application state to allow new scan
    setApplications(apps => apps.map(app => 
      app.id === id 
        ? { ...app, scanned: false, scanOnDemand: false } 
        : app
    ));
  };

  const handleUrlChange = (id: number, url: string) => {
    setScanUrls(prev => ({ ...prev, [id]: url }));
    if (urlErrors[id]) {
      setUrlErrors(prev => ({ ...prev, [id]: '' }));
    }
  };

  const isValidUrl = (urlString: string): boolean => {
    try {
      const url = new URL(urlString);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (e) {
      return false;
    }
  };

  const handleStartScan = async (id: number) => {
    const url = scanUrls[id];
    if (!url || url.trim() === '') {
      setUrlErrors(prev => ({ ...prev, [id]: 'Please enter a URL to scan' }));
      return;
    }
    if (!isValidUrl(url.trim())) {
      setUrlErrors(prev => ({ ...prev, [id]: 'Please enter a valid URL (must start with http:// or https://)' }));
      return;
    }
    // Clear any errors
    setUrlErrors(prev => ({ ...prev, [id]: '' }));

    // Set scanning state
    setScanningAppId(id);

    try {
      const csrfToken = getCsrfToken();
      
      // Make POST request to Python application with the URL in the body
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/scan/`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken || '',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Scan started successfully:', result);
        
        // Mark application as scanned
        setApplications(apps => apps.map(app => 
          app.id === id ? { ...app, scanned: true } : app
        ));
        
        // Navigate to scan page to show results with scan data
        const app = applications.find(a => a.id === id);
        // Store scan results in sessionStorage to pass to scan page
        sessionStorage.setItem('scanResults', JSON.stringify(result));
        // Also store in localStorage for viewing later
        localStorage.setItem(`scanResults_${id}`, JSON.stringify(result));
        router.push(`/scan?appId=${id}&appName=${encodeURIComponent(app?.name || '')}&scanUrl=${encodeURIComponent(url.trim())}`);
      } else {
        const error = await response.json().catch(() => ({ message: 'Unknown error' }));
        console.error('Scan failed:', error);
        setScanningAppId(null);
        alert(`Scan failed: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Scan error:', error);
      setScanningAppId(null);
      alert('Failed to start scan. Please check console for details.');
    }
  };

  const triggerFileInput = (id: number) => {
    console.log('Triggering file input for app:', id);
    const input = fileInputRefs.current[id];
    if (input) {
      console.log('File input found, clicking...');
      input.click();
    } else {
      console.error('File input ref not found for app:', id);
    }
  };

  const filteredApplications = filterStatus === "all" 
    ? applications 
    : applications.filter(app => app.status === filterStatus);

  const totalPages = Math.ceil(filteredApplications.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedApplications = filteredApplications.slice(startIndex, startIndex + rowsPerPage);

  const renderPagination = () => {
    const pages = [];
    for (let i = 1; i <= Math.min(totalPages, 5); i++) {
      pages.push(i);
    }
    if (totalPages > 5) {
      pages.push(-1); // ellipsis
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="p-2 md:p-4">
      {/* Professional Loading Overlay */}
      {scanningAppId !== null && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 animate-fadeIn">
            <div className="flex flex-col items-center">
              {/* Animated Loader */}
              <div className="relative w-24 h-24 mb-6">
                <div className="absolute inset-0 border-4 border-indigo-200 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-transparent border-t-indigo-600 rounded-full animate-spin"></div>
                <div className="absolute inset-2 border-4 border-transparent border-t-purple-600 rounded-full animate-spin-slow"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg className="w-10 h-10 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
              </div>

              {/* Loading Text */}
              <h3 className="text-xl font-bold text-gray-800 mb-2">Scanning in Progress</h3>
              <p className="text-gray-600 text-center mb-4">
                Analyzing security vulnerabilities for{' '}
                <span className="font-semibold text-indigo-600">
                  {applications.find(app => app.id === scanningAppId)?.name}
                </span>
              </p>

              {/* Progress Indicators */}
              <div className="w-full space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span>Initiating security scan...</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse animation-delay-200"></div>
                  <span>Analyzing vulnerabilities...</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse animation-delay-400"></div>
                  <span>Preparing results...</span>
                </div>
              </div>

              {/* Loading Bar */}
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 h-2 rounded-full animate-loading-bar"></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 gap-4">
        <h1 className="text-lg md:text-xl font-bold text-gray-800">Configuration</h1>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
          {/* Search Bar */}
          <div className="relative w-full sm:w-auto">
            <input
              type="text"
              placeholder="Search..."
              className="w-full sm:w-80 px-4 py-2 pl-4 pr-10 rounded-full bg-indigo-100 text-gray-700 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
              className="flex items-center gap-3 bg-white px-4 py-2 rounded-full shadow hover:shadow-md transition-shadow"
            >
              <div className="w-8 h-8 bg-gradient-to-br from-pink-400 to-orange-400 rounded-full flex items-center justify-center text-white font-semibold text-sm">
                {user?.first_name?.[0] || 'U'}{user?.last_name?.[0] || 'U'}
              </div>
              <span className="text-sm font-medium text-gray-700">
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

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row justify-end gap-2 mb-4">
        <button className="w-full sm:w-auto px-4 py-1.5 text-sm bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium transition-all shadow">
          Add Configuration
        </button>
        <button className="px-4 py-1.5 text-sm bg-red-500 hover:bg-red-600 text-white rounded-lg font-medium transition-all shadow">
          Delete Configuration
        </button>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-xl shadow-sm border border-purple-100 overflow-hidden">
        {/* Table Header */}
        <div className="p-4 border-b border-purple-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-gray-800 mb-0.5">Currently Configure Applications</h2>
              <p className="text-xs text-gray-500">View and manage your applications</p>
            </div>
            <div className="flex items-center gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5 text-white bg-indigo-600 rounded p-1"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z"
                />
              </svg>
              <span className="text-sm text-gray-600">
                Filter by: <span className="text-indigo-600 font-medium">dates | Status</span>
              </span>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto -mx-2 md:mx-0">
          <div className="inline-block min-w-full align-middle">
          <table className="w-full min-w-max">
            <thead>
              <tr className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
                <th className="px-3 py-2 text-left text-xs font-semibold">#</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Application Name</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Configuration</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Start Date</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Status</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Action</th>
                <th className="px-3 py-2 text-left text-xs font-semibold">Scan URL</th>
                <th className="px-3 py-2 text-center text-xs font-semibold">Scan Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedApplications.map((app, index) => (
                <tr
                  key={app.id}
                  className={`border-b border-purple-50 ${
                    index % 2 === 0 ? "bg-purple-50/30" : "bg-white"
                  } hover:bg-purple-50/50 transition-colors`}
                >
                  <td className="px-3 py-2 text-xs text-gray-700">{app.id}</td>
                  <td className="px-3 py-2 text-xs text-gray-700">{app.name}</td>
                  <td className="px-3 py-2 text-xs text-gray-700">{app.configuration}</td>
                  <td className="px-3 py-2 text-xs text-gray-700">{app.startDate}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                        app.status === "Enabled"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          app.status === "Enabled" ? "bg-green-500" : "bg-red-500"
                        }`}
                      ></span>
                      {app.status}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      {/* Toggle Button */}
                      <button
                        onClick={() => handleToggleStatus(app.id)}
                        className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                          app.status === "Enabled"
                            ? "bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
                            : "bg-red-100 text-red-700 hover:bg-red-200"
                        }`}
                      >
                        <span className="text-xs">{app.status === "Enabled" ? "Disable" : "Enable"}</span>
                        <div
                          className={`w-7 h-3.5 rounded-full transition-colors ${
                            app.status === "Enabled" ? "bg-indigo-600" : "bg-red-600"
                          }`}
                        >
                          <div
                            className={`w-3 h-3 bg-white rounded-full transition-transform ${
                              app.status === "Enabled" ? "translate-x-4" : "translate-x-0.5"
                            } mt-0.5`}
                          ></div>
                        </div>
                      </button>
                    </div>
                  </td>

                  {/* Scan URL Input */}
                  <td className="px-3 py-2">
                    <div>
                      <input
                        type="text"
                        placeholder="Enter URL"
                        value={scanUrls[app.id] || ''}
                        onChange={(e) => handleUrlChange(app.id, e.target.value)}
                        className={`w-full px-3 py-1.5 text-xs rounded-lg bg-indigo-100 text-gray-700 placeholder-gray-500 focus:outline-none focus:ring-2 ${
                          urlErrors[app.id] ? 'ring-2 ring-red-500 focus:ring-red-500' : 'focus:ring-indigo-500'
                        }`}
                      />
                      {urlErrors[app.id] && (
                        <p className="text-red-600 text-xs mt-1">{urlErrors[app.id]}</p>
                      )}
                    </div>
                  </td>

                  {/* Scan Actions - Combined cell */}
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-center gap-1.5">
                      {/* Start Scan Button */}
                      <button
                        onClick={() => handleStartScan(app.id)}
                        disabled={app.scanned || scanningAppId === app.id}
                        title="Start Scan"
                        className={`inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-full transition-all shadow-sm text-xs font-medium ${
                          app.scanned || scanningAppId === app.id
                            ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                            : "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white"
                        }`}
                      >
                        {scanningAppId === app.id ? (
                          <>
                            <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Scanning...
                          </>
                        ) : (
                          'Start Scan'
                        )}
                      </button>

                      {/* Scan Upload Button */}
                      {/* <button
                        onClick={() => {
                          if (!app.scanned) {
                            triggerFileInput(app.id);
                          }
                        }}
                        title="Upload File"
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-all shadow-sm ${
                          app.scanned
                            ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                            : "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white"
                        }`}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={2}
                          stroke="currentColor"
                          className="w-4 h-4"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                          />
                        </svg>
                      </button>
                      <input
                        key={`file-input-${app.id}`}
                        ref={(el) => {
                          fileInputRefs.current[app.id] = el;
                        }}
                        type="file"
                        accept=".log,.json,.txt"
                        onChange={(e) => {
                          console.log('File input onChange triggered', e.target.files);
                          handleFileUpload(app.id, e.target.files?.[0] || null);
                        }}
                        style={{ display: 'none' }}
                      /> */}

                      {/* Scan on Demand Button */}
                      <button
                        onClick={() => handleScanOnDemand(app.id)}
                        disabled={!app.scanned}
                        title="Scan on Demand"
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-all shadow-sm ${
                          app.scanned
                            ? app.scanOnDemand
                              ? "bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700"
                              : "bg-green-100 hover:bg-green-200"
                            : "bg-gray-300 cursor-not-allowed"
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full ${
                          app.scanned
                            ? app.scanOnDemand
                              ? "bg-white"
                              : "bg-green-600"
                            : "bg-gray-500"
                        }`}></div>
                      </button>

                      {/* View Scan Results Button */}
                      <button
                        onClick={() => {
                          if (app.scanned) {
                            // Retrieve scan results from localStorage
                            const storedResults = localStorage.getItem(`scanResults_${app.id}`);
                            if (storedResults) {
                              // Put results in sessionStorage for scan page to read
                              sessionStorage.setItem('scanResults', storedResults);
                            }
                            const url = scanUrls[app.id] || '';
                            router.push(`/scan?appId=${app.id}&appName=${encodeURIComponent(app.name)}&scanUrl=${encodeURIComponent(url)}`);
                          }
                        }}
                        disabled={!app.scanned}
                        title="View Scan Results"
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-all shadow-sm ${
                          app.scanned
                            ? "bg-blue-500 hover:bg-blue-600 text-white"
                            : "bg-gray-300 text-gray-500 cursor-not-allowed"
                        }`}
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={2}
                          stroke="currentColor"
                          className="w-4 h-4"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>

        {/* Pagination */}
        <div className="px-2 md:px-4 py-3 border-t border-purple-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-600">Show</span>
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="px-3 py-1 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
            <span className="text-sm text-gray-600">Row</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>

            {renderPagination().map((page, index) => (
              <button
                key={index}
                onClick={() => page !== -1 && setCurrentPage(page)}
                disabled={page === -1}
                className={`px-3 py-1 rounded-lg text-sm font-medium transition-all ${
                  currentPage === page
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white"
                    : page === -1
                    ? "text-gray-400 cursor-default"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {page === -1 ? "..." : page}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function ConfigurationPage() {
  return (
    <Suspense fallback={
      <div className="p-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      </div>
    }>
      <ConfigurationContent />
    </Suspense>
  );
}