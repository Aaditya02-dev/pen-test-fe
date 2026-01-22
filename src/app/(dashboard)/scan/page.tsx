"use client";
import { useState, useEffect, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

interface Vulnerability {
  id?: number;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  name: string;
  description: string;
  cve?: string;
}

function ScanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const appId = searchParams.get("appId");
  const appName = searchParams.get("appName");
  const fileName = searchParams.get("fileName");
  const scanUrl = searchParams.get("scanUrl");

  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(true);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [scanComplete, setScanComplete] = useState(false);
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const terminalRef = useRef<HTMLDivElement>(null);

  // Ensure component is mounted before starting animations
  useEffect(() => {
    setMounted(true);
  }, []);

  // Simulate file upload
  useEffect(() => {
    if (!mounted) return;

    let progress = 0;
    const uploadInterval = setInterval(() => {
      progress += 10;
      setUploadProgress(progress);
      if (progress >= 100) {
        clearInterval(uploadInterval);
        setTimeout(() => {
          setIsUploading(false);
        }, 500);
      }
    }, 150);

    return () => clearInterval(uploadInterval);
  }, [mounted]);

  // Auto-scroll terminal to bottom when new lines are added
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logLines]);

  // Load scan results from sessionStorage
  useEffect(() => {
    if (!mounted || isUploading) return;

    try {
      const scanResultsStr = sessionStorage.getItem('scanResults');
      if (scanResultsStr) {
        const scanResults = JSON.parse(scanResultsStr);
        
        // Build log lines from output and errors
        const logs: string[] = [];
        
        if (scanResults.output) {
          const outputLines = scanResults.output.split('\n');
          outputLines.forEach((line: string) => {
            if (line.trim()) {
              logs.push(line);
            }
          });
        }
        
        if (scanResults.errors) {
          logs.push(''); // Empty line separator
          logs.push('=== ERRORS ===');
          const errorLines = scanResults.errors.split('\n');
          errorLines.forEach((line: string) => {
            if (line.trim()) {
              logs.push(`ERROR: ${line}`);
            }
          });
        }
        
        if (logs.length === 0) {
          logs.push(`[${new Date().toLocaleTimeString()}] ${scanResults.message || 'Scan completed'}`);
        }
        
        // Display log lines one by one
        let currentIndex = 0;
        const interval = setInterval(() => {
          if (currentIndex < logs.length) {
            setLogLines((prev) => [...prev, logs[currentIndex]]);
            currentIndex++;
          } else {
            clearInterval(interval);
            setScanComplete(true);
            setIsLoading(false);
            
            // Set vulnerabilities from backend
            if (scanResults.vulnerabilities && Array.isArray(scanResults.vulnerabilities)) {
              setVulnerabilities(scanResults.vulnerabilities);
            }
            
            // Clear sessionStorage after reading
            sessionStorage.removeItem('scanResults');
          }
        }, 50);

        return () => clearInterval(interval);
      } else {
        // No scan results in sessionStorage
        setLogLines([`[${new Date().toLocaleTimeString()}] No scan results available`]);
        setScanComplete(true);
        setIsLoading(false);
      }
    } catch (err) {
      console.error('Error loading scan results:', err);
      setError(err instanceof Error ? err.message : 'Failed to load scan results');
      setLogLines([`[${new Date().toLocaleTimeString()}] Error: Failed to load scan results`]);
      setScanComplete(true);
      setIsLoading(false);
    }
  }, [mounted, isUploading]);


  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "CRITICAL":
        return "bg-red-100 text-red-700 border-red-300";
      case "HIGH":
        return "bg-orange-100 text-orange-700 border-orange-300";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-700 border-yellow-300";
      case "LOW":
        return "bg-blue-100 text-blue-700 border-blue-300";
      default:
        return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

  const handleBack = () => {
    // Pass the scanned app ID back to configuration page
    router.push(`/configuration?scanned=${appId}`);
  };

  const downloadPDF = () => {
    // Create a simple HTML table for PDF generation
    const printWindow = window.open('', '', 'height=600,width=800');
    if (!printWindow) return;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Security Scan Report - ${appName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h1 { color: #4F46E5; margin-bottom: 10px; }
            .meta { color: #6B7280; font-size: 14px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #E5E7EB; padding: 12px; text-align: left; }
            th { background-color: #4F46E5; color: white; font-weight: 600; }
            tr:nth-child(even) { background-color: #F9FAFB; }
            .critical { background-color: #FEE2E2; color: #991B1B; font-weight: bold; }
            .high { background-color: #FED7AA; color: #9A3412; font-weight: bold; }
            .medium { background-color: #FEF3C7; color: #92400E; font-weight: bold; }
            .low { background-color: #DBEAFE; color: #1E40AF; font-weight: bold; }
            .summary { margin-top: 20px; display: flex; gap: 20px; }
            .stat { padding: 10px; border-radius: 8px; text-align: center; min-width: 100px; }
          </style>
        </head>
        <body>
          <h1>Security Scan Report</h1>
          <div class="meta">
            <strong>Application:</strong> ${appName}<br>
            ${scanUrl ? `<strong>URL:</strong> ${scanUrl}<br>` : ''}
            <strong>Scan Date:</strong> ${new Date().toLocaleString()}<br>
            <strong>Total Vulnerabilities:</strong> ${vulnerabilities.length}
          </div>
          
          <div class="summary">
            <div class="stat critical">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity === 'CRITICAL').length}</div>
              <div>Critical</div>
            </div>
            <div class="stat high">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity === 'HIGH').length}</div>
              <div>High</div>
            </div>
            <div class="stat medium">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity === 'MEDIUM').length}</div>
              <div>Medium</div>
            </div>
            <div class="stat low">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity === 'LOW').length}</div>
              <div>Low</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Severity</th>
                <th>Vulnerability</th>
                <th>Description</th>
                <th>CVE</th>
              </tr>
            </thead>
            <tbody>
              ${vulnerabilities.map((vuln, index) => `
                <tr>
                  <td>${index + 1}</td>
                  <td><span class="${vuln.severity.toLowerCase()}">${vuln.severity}</span></td>
                  <td>${vuln.name}</td>
                  <td>${vuln.description}</td>
                  <td>${vuln.cve || 'N/A'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <div className="p-2 md:p-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-gray-800">Security Scan - {appName}</h1>
          <p className="text-xs text-gray-500">{fileName ? `File: ${fileName}` : scanUrl ? `URL: ${scanUrl}` : ''}</p>
        </div>
        <button
          onClick={handleBack}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-all shadow w-full sm:w-auto"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-4 h-4"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          Back to Configuration
        </button>
      </div>

      {/* Upload Progress */}
      {isUploading && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
            <h2 className="text-lg font-semibold text-gray-900">Starting scan...</h2>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-indigo-600 to-purple-600 h-3 rounded-full transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
          <p className="text-sm text-gray-600 mt-2">{uploadProgress}% uploaded</p>
        </div>
      )}

      {/* Scan Output Terminal */}
      {!isUploading && (
        <div className="bg-gray-900 rounded-xl p-4 shadow-lg">
          <div className="flex items-center gap-2 mb-3">
            <div className={`w-2 h-2 ${scanComplete ? 'bg-green-500' : 'bg-yellow-500 animate-pulse'} rounded-full`}></div>
            <h3 className="text-xs font-semibold text-white">
              {scanComplete ? 'SCAN COMPLETED' : 'SCANNING IN PROGRESS...'}
            </h3>
          </div>
          <div ref={terminalRef} className="bg-black rounded-lg p-3 h-64 overflow-auto font-mono text-xs">
            {logLines.map((line, index) => (
              <div
                key={index}
                className={`${
                  line?.includes('ERROR') || line?.includes('CRITICAL') ? 'text-red-400' :
                  line?.includes('HIGH') ? 'text-orange-400' :
                  line?.includes('MEDIUM') ? 'text-yellow-400' :
                  line?.includes('LOW') ? 'text-blue-400' :
                  line?.includes('✓') || line?.includes('completed') || line?.includes('successfully') ? 'text-green-400' :
                  line?.includes('===') ? 'text-cyan-400 font-bold' :
                  'text-green-300'
                }`}
              >
                {line}
              </div>
            ))}
            {!scanComplete && (
              <div className="flex items-center gap-1 text-green-400 mt-2">
                <span>$</span>
                <span className="animate-pulse">_</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vulnerability Summary */}
      {!isUploading && scanComplete && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
            <div className="bg-white rounded-xl p-3 shadow-sm border-l-4 border-red-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600">Critical</p>
                  <p className="text-2xl font-bold text-red-600">
                    {vulnerabilities.filter(v => v.severity === 'CRITICAL').length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl p-3 shadow-sm border-l-4 border-orange-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600">High</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {vulnerabilities.filter(v => v.severity === 'HIGH').length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl p-3 shadow-sm border-l-4 border-yellow-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600">Medium</p>
                  <p className="text-2xl font-bold text-yellow-600">
                    {vulnerabilities.filter(v => v.severity === 'MEDIUM').length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl p-3 shadow-sm border-l-4 border-blue-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-600">Low</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {vulnerabilities.filter(v => v.severity === 'LOW').length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* Identified Vulnerabilities */}
      {!isUploading && scanComplete && (
        <div className="bg-white rounded-xl shadow-sm border border-purple-100 overflow-hidden mt-4">
            <div className="p-4 border-b border-purple-100 bg-gradient-to-r from-indigo-50 to-purple-50 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-800">Identified Vulnerabilities</h2>
                <p className="text-xs text-gray-500">Detailed list of security issues found during the scan</p>
              </div>
              <button
                onClick={downloadPDF}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg text-xs font-medium transition-all shadow-sm"
                title="Download PDF Report"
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
                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                  />
                </svg>
                Download PDF
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-max">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">#</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">Severity</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">Vulnerability</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">Description</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-700">CVE</th>
                  </tr>
                </thead>
                <tbody>
                  {vulnerabilities.map((vuln, index) => (
                    <tr key={vuln.id || index} className={`border-b border-gray-100 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-purple-50 transition-colors`}>
                      <td className="px-4 py-3 text-xs text-gray-700">{index + 1}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold border ${getSeverityColor(vuln.severity)}`}>
                          {vuln.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-gray-800">{vuln.name}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{vuln.description}</td>
                      <td className="px-4 py-3 text-xs text-gray-700">
                        {vuln.cve ? (
                          <span className="font-mono bg-gray-100 px-2 py-1 rounded">{vuln.cve}</span>
                        ) : (
                          <span className="text-gray-400">N/A</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
    </div>
  );
}
export default function ScanPage() {
  return (
    <Suspense fallback={
      <div className="p-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading scan page...</p>
          </div>
        </div>
      </div>
    }>
      <ScanContent />
    </Suspense>
  );
}