"use client";
import { useState, useEffect, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { getApiBaseUrl } from "@/lib/api-utils";
import { NetworkScanService } from "@/services/network-scan.service";

// Add traversal animation styles
const traversalStyles = `
  @keyframes traverseDown {
    0% { top: 0; opacity: 0; }
    10% { opacity: 1; }
    90% { opacity: 1; }
    100% { top: 100%; opacity: 0; }
  }
  .traverse-dot {
    animation: traverseDown 2s ease-in-out infinite;
  }
  .traverse-dot:nth-child(2) { animation-delay: 0.4s; }
  .traverse-dot:nth-child(3) { animation-delay: 0.8s; }
  .traverse-dot:nth-child(4) { animation-delay: 1.2s; }
  .traverse-dot:nth-child(5) { animation-delay: 1.6s; }
`;

interface ValidationEvidence {
  id: string;
  validation_run_id: string;
  execution_log: string;
} 

interface ValidationRun {
  id: string;
  vulnerability_id: string;
  method: string;
  decision: string;
  reason: string;
  executed_at: string;
  evidence: ValidationEvidence[];
}

interface RawScannerData {
  host: string;
  port: number;
  title: string;
  details: string;
  severity: string;
}

interface Vulnerability {
  id: string;
  application_id: string;
  job_id: string;
  scanner_name: string;
  title: string;
  name?: string;
  description?: string;
  remediation?: string;
  cve?: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  target_host: string;
  target_port: number;
  raw_scanner_data: RawScannerData;
  validation_runs: ValidationRun[];
}

interface NetworkNode {
  id: string;
  type: string;
  label: string;
  ip?: string;
  ports?: number[];
  service?: string;
  product?: string;
  status?: string;
  riskScore?: string;
  hostname?: string;
  exploitable?: boolean;
  findings?: any[];
}

interface NetworkEdge {
  source: string;
  target: string;
  label?: string;
}

interface NetworkScan {
  id: string;
  application_id: string;
  job_id: string;
  graph_json: any; // Accept any JSON format
  executed_at: string;
}

interface ParsedNetworkData {
  meta: {
    cidr?: string;
    scan_time?: string;
    scan_id?: string;
    risk_level?: string;
    [key: string]: any;
  };
  nodes: NetworkNode[];
  edges: NetworkEdge[];
}

interface BaselineScan {
  id: string;
  application_id: string;
  job_id: string;
  result: {
    host: string;
    open_ports: number[];
    executed_at: string;
    http_checks: any;
  };
  executed_at: string;
}

interface ScanData {
  job: {
    job_id: string;
    application_id: string;
    status: string;
    started_at: string;
    completed_at: string;
    error_message: string | null;
  };
  application_configuration: any;
  baseline_scan: BaselineScan;
  network_scan: NetworkScan;
  vulnerabilities: Vulnerability[];
}

interface PortInfo {
  port: number;
  status: string;
  risk?: string;
}

interface HostInfo {
  id: number;
  ipAddress: string;
  openPorts: PortInfo[];
  risk: string;
}

function ScanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const appId = searchParams.get("appId");
  const appUuid = searchParams.get("appUuid");
  const appName = searchParams.get("appName");
  const fileName = searchParams.get("fileName");
  const scanUrl = searchParams.get("scanUrl");

  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(true);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [scanComplete, setScanComplete] = useState(false);
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [networkScan, setNetworkScan] = useState<NetworkScan | null>(null);
  const [scanData, setScanData] = useState<ScanData | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "vulnerabilities" | "network" | "reports">("overview");
  const [selectedSeverity, setSelectedSeverity] = useState<"ALL" | "Critical" | "High" | "Medium" | "Low">("ALL");
  const terminalRef = useRef<HTMLDivElement>(null);
  const [parsedNetworkData, setParsedNetworkData] = useState<ParsedNetworkData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const detailPanelRef = useRef<HTMLDivElement>(null);
  const [isNetworkScanning, setIsNetworkScanning] = useState(false);
  const [networkScanError, setNetworkScanError] = useState<string | null>(null);

  // Handle node click with smooth scroll
  const handleNodeClick = (node: any) => {
    setSelectedNode(node);
    setTimeout(() => {
      detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Handle network scan trigger
  const handleNetworkScan = async () => {
    try {
      setIsNetworkScanning(true);
      setNetworkScanError(null);
      
      // Get application details from scanData or construct from available data
      const applicationDetails = scanData?.application_configuration || {
        application_id: appId,
        application_uuid: appUuid,
        application_name: appName,
        // Add any other necessary application configuration
      };

      console.log('🔍 Triggering network scan with application details:', applicationDetails);
      
      const response = await NetworkScanService.scanNetwork({
        application_details: applicationDetails
      });

      console.log('✅ Network scan completed:', response);

      // Show loader for 2 minutes before displaying results
      await new Promise(resolve => setTimeout(resolve, 120000)); // 2 minutes = 120000ms

      // Parse the graph_json string
      const graphData = NetworkScanService.parseGraphJson(response.network_scan.graph_json);
      
      // Update network scan data
      const newNetworkScan: NetworkScan = {
        id: response.network_scan.id,
        application_id: appId || appUuid || '',
        job_id: scanData?.job?.job_id || '',
        graph_json: graphData,
        executed_at: response.network_scan.executed_at
      };
      
      setNetworkScan(newNetworkScan);
      
      // Update scanData if it exists
      if (scanData) {
        setScanData({
          ...scanData,
          network_scan: newNetworkScan
        });
      }
      
    } catch (error: any) {
      console.error('❌ Error triggering network scan:', error);
      setNetworkScanError(error?.response?.data?.message || error?.message || 'Failed to trigger network scan');
    } finally {
      setIsNetworkScanning(false);
    }
  };

  // Function to fetch fresh scan results from API
  const fetchScanResults = async (appUuid: string) => {
    try {
      console.log('🔄 Fetching fresh scan results from API for app UUID:', appUuid);
      const baseUrl = getApiBaseUrl();
      const response = await fetch(`${baseUrl}/api/applications/${appUuid}/latest-scan`, {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        console.warn(`⚠️ API endpoint returned ${response.status} - this is expected if the endpoint doesn't exist yet`);
        return null;
      }

      const data = await response.json();
      console.log('✅ Received fresh scan data:', data);
      return data;
    } catch (error) {
      console.warn('⚠️ Error fetching scan results (this is normal if API endpoint is not implemented):', error);
      return null;
    }
  };

  // Helper function to generate detailed logs from scan data
  const generateDetailedLogs = (parsedData: ScanData): string[] => {
    const logs: string[] = [];
    const timestamp = () => `[${new Date().toLocaleTimeString()}]`;
    
    logs.push(`${timestamp()} Connecting to backend...`);
    logs.push(`${timestamp()} Starting vulnerability assessment...`);
    logs.push(`${timestamp()} Initiating security scan...`);
    logs.push('');
    
    // Job information
    if (parsedData.job) {
      logs.push(`${timestamp()} Job ID: ${parsedData.job.job_id}`);
      logs.push(`${timestamp()} Application: ${parsedData.job.application_id}`);
      logs.push(`${timestamp()} Status: ${parsedData.job.status}`);
      logs.push('');
    }
    
    // Network scan details
    if (parsedData.network_scan?.graph_json) {
      logs.push(`${timestamp()} Analyzing network topology...`);
      const graph = parsedData.network_scan.graph_json;
      
      if (graph.nodes && graph.edges) {
        const hosts = graph.nodes.filter((n: any) => n.type === 'host');
        const services = graph.nodes.filter((n: any) => n.type === 'service' || n.type === 'port');
        
        logs.push(`${timestamp()} Network scan completed`);
        logs.push(`${timestamp()}   - Total nodes discovered: ${graph.nodes.length}`);
        logs.push(`${timestamp()}   - Hosts found: ${hosts.length}`);
        logs.push(`${timestamp()}   - Services detected: ${services.length}`);
        logs.push(`${timestamp()}   - Network connections: ${graph.edges.length}`);
        
        // Show each host
        hosts.forEach((host: any, idx: number) => {
          const hostServices = services.filter((s: any) => 
            s.id.startsWith(host.id) || s.label?.includes(host.label)
          );
          logs.push(`${timestamp()}   [Host ${idx + 1}] ${host.label} (${hostServices.length} services)`);
        });
        
        logs.push('');
      }
    }
    
    // Baseline scan details
    if (parsedData.baseline_scan) {
      logs.push(`${timestamp()} Baseline scan executed`);
      logs.push(`${timestamp()}   - Target: ${parsedData.baseline_scan.result?.host || 'N/A'}`);
      logs.push(`${timestamp()}   - Open ports: ${parsedData.baseline_scan.result?.open_ports?.length || 0}`);
      logs.push('');
    }
    
    // Vulnerability scanning
    logs.push(`${timestamp()} Running vulnerability scanners...`);
    
    if (parsedData.vulnerabilities && parsedData.vulnerabilities.length > 0) {
      logs.push(`${timestamp()} Found ${parsedData.vulnerabilities.length} potential vulnerabilities`);
      logs.push('');
      logs.push(`${timestamp()} Validating vulnerabilities...`);
      
      // Count by severity
      const severityCounts = parsedData.vulnerabilities.reduce((acc: any, vuln: Vulnerability) => {
        const sev = vuln.severity.toLowerCase();
        acc[sev] = (acc[sev] || 0) + 1;
        return acc;
      }, {});
      
      if (severityCounts.critical) logs.push(`${timestamp()}   - Critical: ${severityCounts.critical}`);
      if (severityCounts.high) logs.push(`${timestamp()}   - High: ${severityCounts.high}`);
      if (severityCounts.medium) logs.push(`${timestamp()}   - Medium: ${severityCounts.medium}`);
      if (severityCounts.low) logs.push(`${timestamp()}   - Low: ${severityCounts.low}`);
      logs.push('');
      
      // Show each vulnerability being validated
      parsedData.vulnerabilities.forEach((vuln: Vulnerability, idx: number) => {
        logs.push(`${timestamp()} [${idx + 1}/${parsedData.vulnerabilities.length}] ${vuln.title}`);
        logs.push(`${timestamp()}     Scanner: ${vuln.scanner_name}`);
        logs.push(`${timestamp()}     Severity: ${vuln.severity}`);
        logs.push(`${timestamp()}     Target: ${vuln.target_host}:${vuln.target_port}`);
        
        if (vuln.validation_runs && vuln.validation_runs.length > 0) {
          const validationStatus = vuln.validation_runs[0].decision;
          logs.push(`${timestamp()}     Validation: ${validationStatus.toUpperCase()}`);
        }
      });
      
      logs.push('');
      logs.push(`${timestamp()} Vulnerability assessment completed`);
    } else {
      logs.push(`${timestamp()} No vulnerabilities found`);
    }
    
    logs.push('');
    logs.push(`${timestamp()} Scan completed successfully`);
    logs.push(`${timestamp()} Generating report...`);
    
    return logs;
  };

  // Dummy network scan data
  const networkScanData: {
    scanDate: string;
    totalHosts: number;
    network: string;
    hosts: HostInfo[];
  } = {
    scanDate: "01/19/2026",
    totalHosts: 3,
    network: "10.0.0.0/24",
    hosts: [
      { 
        id: 1, 
        ipAddress: "10.0.0.10", 
        openPorts: [{ port: 80, status: "open" }, { port: 443, status: "open" }],
        risk: "low"
      },
      { 
        id: 2, 
        ipAddress: "10.0.0.20", 
        openPorts: [{ port: 3306, status: "open", risk: "high" }],
        risk: "high"
      }
    ]
  };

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

  // Load scan results from API or sessionStorage
  useEffect(() => {
    if (!mounted || isUploading) return;

    const loadScanData = async () => {
      try {
        let parsedScanData: ScanData | null = null;
        
        // First, try to fetch fresh data from API if we have an appUuid
        if (appUuid) {
          try {
            console.log('🔍 Attempting to fetch fresh scan results from API...');
            const freshData = await fetchScanResults(appUuid);
            if (freshData) {
              parsedScanData = freshData as ScanData;
              console.log('✅ Using fresh API data');
            }
          } catch (apiError) {
            console.warn('⚠️ API fetch failed, falling back to sessionStorage:', apiError);
          }
        }
        
        // If API fetch failed or no appId, fall back to sessionStorage
        if (!parsedScanData) {
          // Check if sessionStorage is available
          if (typeof window === 'undefined' || !window.sessionStorage) {
            throw new Error('Session storage is not available');
          }
          
          const scanResultsStr = sessionStorage.getItem('scanResults');
          if (scanResultsStr) {
            let scanResults;
            try {
              scanResults = JSON.parse(scanResultsStr);
              console.log('📦 Using sessionStorage data');
            } catch (parseErr) {
              console.error('Failed to parse scan results:', parseErr);
              throw new Error('Invalid scan results format');
            }
            
            // First, check if scanResults itself is the data (from new immediate navigation)
            if (scanResults.job || scanResults.vulnerabilities || scanResults.network_scan) {
              parsedScanData = scanResults as ScanData;
            } else if (scanResults.output) {
              try {
                // Try to parse output as JSON directly
                parsedScanData = JSON.parse(scanResults.output);
              } catch (parseErr) {
                // Extract JSON from output - look for "Complete Scan Data:"
                try {
                  const outputText = scanResults.output;
                  const jsonStart = outputText.indexOf('Complete Scan Data:');
                  if (jsonStart !== -1) {
                    const jsonText = outputText.substring(jsonStart + 'Complete Scan Data:'.length).trim();
                    parsedScanData = JSON.parse(jsonText);
                  }
                } catch (parseErr2) {
                  // Could not parse scan data JSON
                }
              }
            }
          }
        }
        
        // Build log lines
        let logs: string[] = [];
        
        if (parsedScanData) {
          // Generate detailed logs from parsed data
          logs = generateDetailedLogs(parsedScanData);
          
          // Display logs with animation
          let currentIndex = 0;
          const displayInterval = setInterval(() => {
            if (currentIndex < logs.length) {
              setLogLines(logs.slice(0, currentIndex + 1));
              currentIndex++;
            } else {
              clearInterval(displayInterval);
            }
          }, 30); // 30ms per line for smooth animation
          
          setScanComplete(true);
          setIsLoading(false);
          
          // Set vulnerabilities and network scan from parsed data
          setScanData(parsedScanData);
          
          if (parsedScanData.vulnerabilities && Array.isArray(parsedScanData.vulnerabilities)) {
            setVulnerabilities(parsedScanData.vulnerabilities);
          }
          
          if (parsedScanData.network_scan) {
            setNetworkScan(parsedScanData.network_scan);
          }
          
          // Clear sessionStorage after successful load
          try {
            if (typeof window !== 'undefined' && window.sessionStorage) {
              sessionStorage.removeItem('scanResults');
            }
          } catch (cleanupErr) {
            // Non-critical error, continue execution
          }
        } else {
          // No scan results available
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
    };

    loadScanData();
  }, [mounted, isUploading, appUuid]);

  // Poll for updated scan results while scan is in progress
  useEffect(() => {
    if (!scanComplete && mounted) {
      console.log('\u23f3 Starting polling for scan updates...');
      const pollInterval = setInterval(() => {
        try {
          if (typeof window !== 'undefined' && window.sessionStorage) {
            const scanResultsStr = sessionStorage.getItem('scanResults');
            if (scanResultsStr) {
              const scanResults = JSON.parse(scanResultsStr);
              
              // Check if scan completed in background - either success:true OR not inProgress with actual data
              const isComplete = scanResults.inProgress === false || scanResults.message?.includes('completed successfully');
              
              if (isComplete) {
                console.log('\u2713 Scan completed, processing results...');
                // Parse the updated results
                let parsedScanData: ScanData | null = null;
                
                // Try to extract scan data from various response formats
                if (scanResults.job || scanResults.vulnerabilities || scanResults.network_scan) {
                  parsedScanData = scanResults as ScanData;
                  console.log('\u2713 Found scan data in response');
                } else if (scanResults.output) {
                  try {
                    // Try parsing output as JSON directly
                    parsedScanData = JSON.parse(scanResults.output);
                    console.log('\u2713 Parsed scan data from output');
                  } catch (e) {
                    // Try to extract JSON from output text
                    try {
                      const outputText = scanResults.output;
                      const jsonStart = outputText.indexOf('Complete Scan Data:');
                      if (jsonStart !== -1) {
                        const jsonText = outputText.substring(jsonStart + 'Complete Scan Data:'.length).trim();
                        parsedScanData = JSON.parse(jsonText);
                        console.log('\u2713 Extracted scan data from output marker');
                      }
                    } catch (e2) {
                      console.warn('Could not parse updated scan results:', e);
                    }
                  }
                }
                
                if (parsedScanData) {
                  console.log('\u2713 Updating UI with scan data');
                  setScanData(parsedScanData);
                  
                  if (parsedScanData.vulnerabilities && Array.isArray(parsedScanData.vulnerabilities)) {
                    console.log('\u2713 Updating vulnerabilities:', parsedScanData.vulnerabilities.length);
                    setVulnerabilities(parsedScanData.vulnerabilities);
                  }
                  
                  if (parsedScanData.network_scan) {
                    console.log('\u2713 Updating network scan');
                    setNetworkScan(parsedScanData.network_scan);
                  }
                  
                  // Generate and display detailed logs with animation
                  const detailedLogs = generateDetailedLogs(parsedScanData);
                  let currentIndex = 0;
                  const displayInterval = setInterval(() => {
                    if (currentIndex < detailedLogs.length) {
                      setLogLines(detailedLogs.slice(0, currentIndex + 1));
                      currentIndex++;
                    } else {
                      clearInterval(displayInterval);
                    }
                  }, 30); // 30ms per line for smooth animation
                  
                  setScanComplete(true);
                  setIsLoading(false);
                  
                  // Clear sessionStorage after successful processing
                  try {
                    if (typeof window !== 'undefined' && window.sessionStorage) {
                      sessionStorage.removeItem('scanResults');
                      console.log('\u2713 Cleared sessionStorage');
                    }
                  } catch (cleanupErr) {
                    console.error('Failed to clear sessionStorage:', cleanupErr);
                  }
                } else {
                  console.warn('\u26a0 No parsable scan data found in completed response');
                }
              }
            }
          }
        } catch (err) {
          console.error('Error polling for scan updates:', err);
        }
      }, 2000); // Poll every 2 seconds

      return () => {
        console.log('\u23f9 Stopping poll interval');
        clearInterval(pollInterval);
      };
    }
  }, [scanComplete, mounted]);


  // Parse different JSON formats for network diagram
  const parseNetworkData = (data: any): ParsedNetworkData => {
    const nodes: NetworkNode[] = [];
    const edges: NetworkEdge[] = [];
    const meta: any = {};

    // New backend format: IP addresses as keys with services array
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      console.log('Parsing backend network scan format (IP-based)');
      
      // Extract network CIDR from IP addresses
      const ips = Object.keys(data);
      if (ips.length > 0) {
        const firstIp = ips[0];
        const ipParts = firstIp.split('.');
        if (ipParts.length === 4) {
          meta.cidr = `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}.0/24`;
        }
      }
      meta.scan_time = new Date().toISOString();
      
      // Create network node
      if (meta.cidr) {
        nodes.push({
          id: meta.cidr,
          type: 'network',
          label: meta.cidr,
        });
      }
      
      // Parse each IP and its services
      Object.keys(data).forEach((ip: string) => {
        const hostData = data[ip];
        
        // Create host node
        const hostId = ip;
        nodes.push({
          id: hostId,
          type: 'host',
          label: ip,
          ip: ip,
          status: hostData.status,
        });
        
        // Connect network to host
        if (meta.cidr) {
          edges.push({
            source: meta.cidr,
            target: hostId,
          });
        }
        
        // Parse services
        if (hostData.services && Array.isArray(hostData.services)) {
          hostData.services.forEach((service: any, idx: number) => {
            const portId = `${hostId}:${service.port}`;
            
            // Check if service has vulnerabilities
            let hasVulns = false;
            let vulnFindings: any[] = [];
            
            if (service.vulns) {
              if (typeof service.vulns === 'object' && service.vulns !== null) {
                // Parse vulnerability object
                Object.keys(service.vulns).forEach(vulnName => {
                  const vulnDetails = service.vulns[vulnName];
                  if (vulnDetails && !vulnDetails.includes('None found') && 
                      !vulnDetails.includes("Couldn't find") &&
                      vulnDetails.includes('VULNERABLE')) {
                    hasVulns = true;
                    vulnFindings.push({
                      name: vulnName,
                      description: vulnDetails
                    });
                  }
                });
              }
            }
            
            nodes.push({
              id: portId,
              type: 'service',
              label: `${service.name} (${service.port})`,
              ip: hostId,
              ports: [service.port],
              service: service.name,
              product: service.product,
              status: 'open',
              exploitable: hasVulns,
              riskScore: hasVulns ? 'high' : 'low',
              findings: vulnFindings.length > 0 ? vulnFindings : undefined,
            });
            
            // Connect host to service
            edges.push({
              source: hostId,
              target: portId,
              label: service.name,
            });
          });
        }
      });
    }
    // Legacy format with nodes and edges arrays
    else if (data && data.nodes && data.edges) {
      console.log('Parsing legacy network data format');
      if (data.meta) Object.assign(meta, data.meta);
      
      // Parse nodes directly
      data.nodes.forEach((node: any) => {
        nodes.push({
          id: node.id,
          type: node.kind || node.type || 'host',
          label: node.label || node.id,
          ip: node.id.includes(':') ? node.id.split(':')[0] : (node.ip || node.id),
          ports: node.id.includes(':') ? [parseInt(node.id.split(':')[1])] : (node.ports || []),
          service: node.service,
          product: node.product,
          hostname: node.hostname,
          status: node.status,
          exploitable: node.exploitable,
          riskScore: node.riskScore,
          findings: node.findings,
        });
      });
      
      // Parse edges directly
      data.edges.forEach((edge: any) => {
        edges.push({
          source: edge.from || edge.source,
          target: edge.to || edge.target,
          label: edge.label,
        });
      });
    }
    else {
      console.warn('Unknown network data format:', data);
    }

    return { meta, nodes, edges };
  };

  // Parse network data when networkScan changes
  useEffect(() => {
    if (networkScan && networkScan.graph_json) {
      try {
        // Parse graph_json if it's a string
        let graphData = networkScan.graph_json;
        if (typeof graphData === 'string') {
          console.log('Parsing graph_json string...');
          graphData = JSON.parse(graphData);
        }
        
        const parsed = parseNetworkData(graphData);
        setParsedNetworkData(parsed);
        console.log('Parsed network data:', parsed);
      } catch (error) {
        console.error('Error parsing network data:', error);
      }
    }
  }, [networkScan]);


  const getSeverityColor = (severity: string) => {
    const severityUpper = severity.toUpperCase();
    switch (severityUpper) {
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

  // Filter vulnerabilities based on selected severity
  const filteredVulnerabilities = selectedSeverity === "ALL" 
    ? vulnerabilities 
    : vulnerabilities.filter(v => v.severity.toUpperCase() === selectedSeverity.toUpperCase());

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
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity.toUpperCase() === 'CRITICAL').length}</div>
              <div>Critical</div>
            </div>
            <div class="stat high">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity.toUpperCase() === 'HIGH').length}</div>
              <div>High</div>
            </div>
            <div class="stat medium">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity.toUpperCase() === 'MEDIUM').length}</div>
              <div>Medium</div>
            </div>
            <div class="stat low">
              <div style="font-size: 24px; font-weight: bold;">${vulnerabilities.filter(v => v.severity.toUpperCase() === 'LOW').length}</div>
              <div>Low</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Severity</th>
                <th>Scanner</th>
                <th>Vulnerability</th>
                <th>Target</th>
                <th>Port</th>
              </tr>
            </thead>
            <tbody>
              ${vulnerabilities.map((vuln, index) => `
                <tr>
                  <td>${index + 1}</td>
                  <td><span class="${vuln.severity.toLowerCase()}">${vuln.severity.toUpperCase()}</span></td>
                  <td>${vuln.scanner_name || 'N/A'}</td>
                  <td>${vuln.title}</td>
                  <td>${vuln.target_host}</td>
                  <td>${vuln.target_port}</td>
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
    <div className="page-padding">
      <style dangerouslySetInnerHTML={{ __html: traversalStyles }} />
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="text-page-title">Security Scan - {appName}</h1>
          <p className="text-tiny">{fileName ? `File: ${fileName}` : scanUrl ? `URL: ${scanUrl}` : ''}</p>
        </div>
        <button
          onClick={handleBack}
          className="btn-primary bg-indigo-600 hover:bg-indigo-700 text-white shadow w-full sm:w-auto flex items-center justify-center gap-2"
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

      {/* Tab Navigation */}
      {!isUploading && (
        <div className="bg-white rounded-t-xl shadow-sm border border-gray-200 overflow-hidden mt-4 md:mt-6">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab("overview")}
              className={`px-4 md:px-6 py-3 text-sm md:text-base font-medium transition-all ${
                activeTab === "overview"
                  ? "text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab("vulnerabilities")}
              className={`px-4 md:px-6 py-3 text-sm md:text-base font-medium transition-all ${
                activeTab === "vulnerabilities"
                  ? "text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              Vulnerabilities
            </button>
            <button
              onClick={() => setActiveTab("network")}
              className={`px-4 md:px-6 py-3 text-sm md:text-base font-medium transition-all ${
                activeTab === "network"
                  ? "text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              Network Scan
            </button>
            <button
              onClick={() => setActiveTab("reports")}
              className={`px-4 md:px-6 py-3 text-sm md:text-base font-medium transition-all ${
                activeTab === "reports"
                  ? "text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
              }`}
            >
              Reports
            </button>
          </div>
        </div>
      )}

      {/* Overview Tab - Vulnerability Chart & Terminal */}
      {!isUploading && activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left Side - Donut Chart */}
          <div className="bg-gradient-to-br from-white to-indigo-50 rounded-xl shadow-lg border border-indigo-100 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-800">Vulnerabilities Overview</h3>
              <div className="px-3 py-1 bg-indigo-100 rounded-full">
                <span className="text-xs font-semibold text-indigo-700">Total: {vulnerabilities.length}</span>
              </div>
            </div>
            {vulnerabilities.length > 0 ? (
              <div className="relative">
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Critical', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'CRITICAL').length, color: '#DC2626' },
                        { name: 'High', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'HIGH').length, color: '#EA580C' },
                        { name: 'Medium', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'MEDIUM').length, color: '#CA8A04' },
                        { name: 'Low', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'LOW').length, color: '#2563EB' }
                      ].filter(item => item.value > 0)}
                      cx="50%"
                      cy="45%"
                      innerRadius={70}
                      outerRadius={110}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {[
                        { name: 'Critical', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'CRITICAL').length, color: '#DC2626' },
                        { name: 'High', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'HIGH').length, color: '#EA580C' },
                        { name: 'Medium', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'MEDIUM').length, color: '#CA8A04' },
                        { name: 'Low', value: vulnerabilities.filter(v => v.severity.toUpperCase() === 'LOW').length, color: '#2563EB' }
                      ].filter(item => item.value > 0).map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.color}
                          stroke="#fff"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: 'rgba(255, 255, 255, 0.95)',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
                      }}
                      formatter={(value: any, name: any, props: any) => {
                        const total = vulnerabilities.length;
                        const percentage = ((value / total) * 100).toFixed(1);
                        return [`${value} (${percentage}%)`, 'Vulnerabilities'];
                      }}
                    />
                    <Legend 
                      verticalAlign="bottom" 
                      height={50}
                      iconType="circle"
                      iconSize={10}
                      formatter={(value, entry: any) => {
                        const colors: Record<string, string> = {
                          'Critical': 'text-red-700',
                          'High': 'text-orange-700',
                          'Medium': 'text-yellow-700',
                          'Low': 'text-blue-700'
                        };
                        const total = vulnerabilities.length;
                        const percentage = ((entry.payload.value / total) * 100).toFixed(1);
                        return (
                          <span className={`text-sm font-medium ${colors[value] || 'text-gray-700'}`}>
                            {value} <span className="font-bold">{entry.payload.value} ({percentage}%)</span>
                          </span>
                        );
                      }}
                      wrapperStyle={{
                        paddingTop: '20px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                
                {/* Center Statistics */}
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none" style={{ marginTop: '-25px' }}>
                  <div className="text-3xl font-bold text-gray-800">{vulnerabilities.length}</div>
                  <div className="text-xs text-gray-600 font-medium">Issues Found</div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.5}
                      stroke="currentColor"
                      className="w-8 h-8 text-green-600"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
                      />
                    </svg>
                  </div>
                  <p className="text-sm text-gray-600">No vulnerabilities found</p>
                </div>
              </div>
            )}
          </div>

          {/* Right Side - Terminal */}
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
        </div>
      )}

      {/* Vulnerabilities Tab - Vulnerability Summary */}
      {!isUploading && scanComplete && activeTab === "vulnerabilities" && (
        <>
          <div className="bg-white shadow-sm border-x border-gray-200 flex flex-nowrap">
            {/* Total Vulnerabilities Card */}
            <div 
              onClick={() => setSelectedSeverity("ALL")}
              className={`flex-1 p-3 border-l-4 cursor-pointer transition-all hover:shadow-md ${
                selectedSeverity === "ALL" 
                  ? "border-indigo-600 bg-indigo-50" 
                  : "border-indigo-500 bg-white"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-600">Total</p>
                  <div className="w-7 h-7 bg-indigo-100 rounded flex items-center justify-center">
                    <svg className="w-4 h-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-indigo-600">{vulnerabilities.length}</p>
              </div>
            </div>

            {/* Critical Card */}
            <div 
              onClick={() => setSelectedSeverity("Critical")}
              className={`flex-1 p-3 border-l-4 cursor-pointer transition-all hover:shadow-md ${
                selectedSeverity.toUpperCase() === "CRITICAL" 
                  ? "border-red-600 bg-red-50" 
                  : "border-red-500 bg-white"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-600">Critical</p>
                  <div className="w-7 h-7 bg-red-100 rounded flex items-center justify-center">
                    <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-red-600">
                  {vulnerabilities.filter(v => v.severity.toUpperCase() === 'CRITICAL').length}
                </p>
              </div>
            </div>

            {/* High Card */}
            <div 
              onClick={() => setSelectedSeverity("High")}
              className={`flex-1 p-3 border-l-4 cursor-pointer transition-all hover:shadow-md ${
                selectedSeverity.toUpperCase() === "HIGH" 
                  ? "border-orange-600 bg-orange-50" 
                  : "border-orange-500 bg-white"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-600">High</p>
                  <div className="w-7 h-7 bg-orange-100 rounded flex items-center justify-center">
                    <svg className="w-4 h-4 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-orange-600">
                  {vulnerabilities.filter(v => v.severity.toUpperCase() === 'HIGH').length}
                </p>
              </div>
            </div>

            {/* Medium Card */}
            <div 
              onClick={() => setSelectedSeverity("Medium")}
              className={`flex-1 p-3 border-l-4 cursor-pointer transition-all hover:shadow-md ${
                selectedSeverity.toUpperCase() === "MEDIUM" 
                  ? "border-yellow-600 bg-yellow-50" 
                  : "border-yellow-500 bg-white"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-600">Medium</p>
                  <div className="w-7 h-7 bg-yellow-100 rounded flex items-center justify-center">
                    <svg className="w-4 h-4 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-yellow-600">
                  {vulnerabilities.filter(v => v.severity.toUpperCase() === 'MEDIUM').length}
                </p>
              </div>
            </div>

            {/* Low Card */}
            <div 
              onClick={() => setSelectedSeverity("Low")}
              className={`flex-1 p-3 border-l-4 cursor-pointer transition-all hover:shadow-md ${
                selectedSeverity.toUpperCase() === "LOW" 
                  ? "border-blue-600 bg-blue-50" 
                  : "border-blue-500 bg-white"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-600">Low</p>
                  <div className="w-7 h-7 bg-blue-100 rounded flex items-center justify-center">
                    <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-bold text-blue-600">
                  {vulnerabilities.filter(v => v.severity.toUpperCase() === 'LOW').length}
                </p>
              </div>
            </div>
          </div>

          {/* Identified Vulnerabilities */}
          <div className="card mt-3">
            <div className="card-padding border-b border-purple-100 bg-gradient-to-r from-indigo-50 to-purple-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-card-title">Identified Vulnerabilities</h2>
                <p className="text-tiny">
                  {selectedSeverity === "ALL" 
                    ? "Detailed list of security issues found during the scan" 
                    : `Showing ${selectedSeverity.toLowerCase()} severity vulnerabilities`}
                </p>
              </div>
              {vulnerabilities.length > 0 && (
                <button
                  onClick={downloadPDF}
                  className="btn-secondary bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-sm w-full sm:w-auto flex items-center justify-center gap-2"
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
              )}
            </div>
            {filteredVulnerabilities.length === 0 ? (
              <div className="p-12 sm:p-16 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-green-100 to-emerald-100 rounded-full flex items-center justify-center mb-6">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-10 h-10 sm:w-12 sm:h-12 text-green-600"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-2">No Vulnerabilities Found</h3>
                <p className="text-sm sm:text-base text-gray-600 max-w-md">
                  {vulnerabilities.length === 0 
                    ? "Great news! The security scan did not identify any vulnerabilities in this application. Your application appears to be secure."
                    : `No ${selectedSeverity.toLowerCase()} severity vulnerabilities found. Click on "Total" to view all vulnerabilities.`}
                </p>
              </div>
            ) : (
              <div className="responsive-table-container">
                <table className="responsive-table">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">#</th>
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">Severity</th>
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">Scanner</th>
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">Vulnerability</th>
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">Target</th>
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">Port</th>
                      <th className="px-2 md:px-4 py-2 md:py-3 text-left text-xs md:text-sm font-semibold text-gray-700">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVulnerabilities.map((vuln, index) => {
                      const validationStatus = vuln.validation_runs && vuln.validation_runs.length > 0 
                        ? vuln.validation_runs[0].decision 
                        : 'pending';
                      
                      return (
                        <tr key={vuln.id || index} className={`border-b border-gray-100 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-purple-50 transition-colors`}>
                          <td className="px-4 py-3 text-xs text-gray-700">{index + 1}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold border ${getSeverityColor(vuln.severity)}`}>
                              {vuln.severity.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-gray-800">
                            {vuln.scanner_name || 'N/A'}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-gray-800">
                            {vuln.title}
                            {vuln.raw_scanner_data?.details && (
                              <p className="text-xs text-gray-500 mt-1">{vuln.raw_scanner_data.details}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-600">
                            {vuln.target_host}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-700">
                            <span className="font-mono bg-gray-100 px-2 py-1 rounded">{vuln.target_port}</span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                              validationStatus === 'exploitable' ? 'bg-red-100 text-red-700' :
                              validationStatus === 'not_exploitable' ? 'bg-green-100 text-green-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                              {validationStatus === 'exploitable' ? 'Exploitable' :
                               validationStatus === 'not_exploitable' ? 'Not Exploitable' :
                               'Pending'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Network Scan Tab */}
      {!isUploading && activeTab === "network" && (
        <div className="bg-white rounded-b-xl shadow-sm border border-t-0 border-gray-200">
          {/* Scan Summary */}
          <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-indigo-50 to-purple-50">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-800">Network Scan Summary</h2>
              <button
                onClick={handleNetworkScan}
                disabled={isNetworkScanning}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-6 py-2.5 rounded-lg font-semibold shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isNetworkScanning ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Scanning...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3.5a5.5 5.5 0 105.5 5.5M15 9a6 6 0 11-12 0 6 6 0 0112 0z" />
                      <circle cx="9" cy="9" r="1.5" fill="currentColor" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.5 16.5l4.5 4.5" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5.5c1.933 0 3.5 1.567 3.5 3.5M9 7c1.105 0 2 .895 2 2" opacity="0.6" />
                    </svg>
                    Scan Network
                  </>
                )}
              </button>
            </div>
            {networkScanError && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                <p className="text-sm font-medium">Error: {networkScanError}</p>
              </div>
            )}
            {networkScan ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Network CIDR:</p>
                  <p className="text-base font-semibold text-gray-800">{networkScan.graph_json?.meta?.cidr || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Scan Time:</p>
                  <p className="text-base font-semibold text-gray-800">
                    {new Date(networkScan.graph_json?.meta?.scan_time || networkScan.executed_at).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Nodes:</p>
                  <p className="text-base font-semibold text-gray-800">{networkScan.graph_json?.nodes?.length || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Edges:</p>
                  <p className="text-base font-semibold text-gray-800">{networkScan.graph_json?.edges?.length || 0}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600">No network scan data available</p>
            )}
          </div>

          {/* Discovered Nodes Table */}
          {networkScan && networkScan.graph_json?.nodes && networkScan.graph_json.nodes.length > 0 && (
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Discovered Nodes</h2>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-indigo-600">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider">
                        Node ID
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider">
                        Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider">
                        Label
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider">
                        IP Address
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider">
                        Open Ports
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {parsedNetworkData && parsedNetworkData.nodes.map((node: NetworkNode, index: number) => (
                      <tr key={node.id || index} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm font-medium text-gray-900">{node.id}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                            node.type === 'network' ? 'bg-indigo-100 text-indigo-700' :
                            node.type === 'host' ? 'bg-blue-100 text-blue-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {node.type}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm text-gray-900">{node.label}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm text-gray-700">{node.ip || 'N/A'}</span>
                        </td>
                        <td className="px-6 py-4">
                          {node.ports && node.ports.length > 0 ? (
                            <div className="flex items-center gap-1 flex-wrap">
                              {node.ports.map((port: number, idx: number) => (
                                <span key={idx} className="text-sm text-gray-700">
                                  {port}{idx < (node.ports?.length || 0) - 1 && ','}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">N/A</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Network Diagram Visualization */}
          {networkScan && parsedNetworkData && parsedNetworkData.nodes.length > 0 && (
            <div className="p-6">
              <div className="mb-4">
                <h2 className="text-xl font-bold text-gray-800 mb-2">Interactive Network Topology</h2>
                <p className="text-sm text-gray-600">Click on nodes to view detailed information</p>
              </div>
              
              {isNetworkScanning ? (
                // Show loader during network scan
                <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50 rounded-xl p-16 border border-gray-200 shadow-sm relative">
                  <div className="flex flex-col items-center justify-center space-y-6">
                    <div className="relative">
                      <div className="w-20 h-20 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                      <div className="absolute inset-0 w-20 h-20 border-4 border-transparent border-t-purple-600 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
                    </div>
                    <div className="text-center">
                      <h3 className="text-xl font-bold text-gray-800 mb-2">Scanning Network Topology</h3>
                      <p className="text-sm text-gray-600 mb-4">Analyzing network structure and discovering devices...</p>
                      <div className="flex items-center justify-center gap-1">
                        <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-2 h-2 bg-purple-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Legend */}
                  <div className="flex flex-wrap gap-4 mb-6 p-4 bg-white rounded-lg border border-gray-200">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm"></div>
                  <span className="text-xs text-gray-700 font-medium">Idle Hosts</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500 shadow-sm"></div>
                  <span className="text-xs text-gray-700 font-medium">Active Services</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-amber-500 shadow-sm"></div>
                  <span className="text-xs text-gray-700 font-medium">Multiple Services</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500 shadow-sm"></div>
                  <span className="text-xs text-gray-700 font-medium">Vulnerabilities</span>
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50 rounded-xl p-8 border border-gray-200 shadow-sm relative">
                {/* Network Node */}
                {parsedNetworkData.nodes.filter(n => n.type === 'network').map((node, idx) => (
                  <div key={node.id || idx} className="flex flex-col items-center mb-8">
                    <div 
                      onClick={() => handleNodeClick(node)}
                      className="group cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-2xl"
                    >
                      <div className={`relative bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-700 rounded-lg px-6 py-3 shadow-md border-2 border-indigo-400/50 ${
                        selectedNode?.id === node.id ? 'ring-4 ring-purple-400 ring-offset-2' : ''
                      }`}>
                        <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded-lg"></div>
                        <div className="relative text-center">
                          <div className="text-[10px] font-bold text-indigo-100 uppercase tracking-wider mb-1">Network Segment</div>
                          <div className="text-lg font-bold text-white">{node.label}</div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Connection Line to hosts */}
                    <div className="w-1 h-12 bg-gradient-to-b from-indigo-500 to-gray-400 relative shadow-sm">
                      {/* Animated traversal dots */}
                      <div className="absolute left-1/2 -translate-x-1/2 w-2 h-2 bg-blue-400 rounded-full shadow-lg traverse-dot"></div>
                      <div className="absolute left-1/2 -translate-x-1/2 w-2 h-2 bg-blue-400 rounded-full shadow-lg traverse-dot"></div>
                      <div className="absolute left-1/2 -translate-x-1/2 w-2 h-2 bg-blue-400 rounded-full shadow-lg traverse-dot"></div>
                      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-2.5 h-2.5 bg-indigo-500 rounded-full shadow"></div>
                    </div>
                    
                    {/* Horizontal distribution line */}
                    <div className="relative w-full h-1">
                      <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-[90%] h-1 bg-gradient-to-r from-transparent via-gray-400 to-transparent shadow-sm"></div>
                    </div>
                  </div>
                ))}

                {/* Host Nodes Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2 mb-8 relative">
                  {parsedNetworkData.nodes.filter(n => n.type === 'host').map((node, idx) => {
                    const serviceNodes = parsedNetworkData.nodes.filter((n: any) => 
                      (n.type === 'service' || n.type === 'port') && 
                      (n.ip === node.ip || n.label?.includes(node.label) || n.id?.startsWith(node.id))
                    );
                    const hasVulnerableService = serviceNodes.some((s: any) => s.exploitable || s.riskScore === 'high');
                    const serviceCount = serviceNodes.length;
                    
                    let colorClass, borderClass, iconBg;
                    if (hasVulnerableService) {
                      colorClass = 'from-red-500 to-red-600';
                      borderClass = 'border-red-400/60';
                      iconBg = 'bg-red-500';
                    } else if (serviceCount >= 3) {
                      colorClass = 'from-amber-500 to-amber-600';
                      borderClass = 'border-amber-400/60';
                      iconBg = 'bg-amber-500';
                    } else if (serviceCount > 0) {
                      colorClass = 'from-blue-500 to-blue-600';
                      borderClass = 'border-blue-400/60';
                      iconBg = 'bg-blue-500';
                    } else {
                      colorClass = 'from-emerald-500 to-emerald-600';
                      borderClass = 'border-emerald-400/60';
                      iconBg = 'bg-emerald-500';
                    }

                    return (
                      <div key={node.id || idx} className="flex flex-col items-center">
                        {/* Connection line from network to host */}
                        <div className="w-1 h-6 bg-gradient-to-b from-gray-500 to-gray-400 mb-1 shadow-sm relative">
                          {/* Animated dot - red if vulnerable, green if safe */}
                          <div className={`absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full shadow-lg traverse-dot ${
                            hasVulnerableService ? 'bg-red-500' : 'bg-emerald-500'
                          }`}></div>
                        </div>
                        <div 
                          onClick={() => handleNodeClick(node)}
                          className="group cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-xl w-full"
                        >
                          <div className={`relative bg-gradient-to-br ${colorClass} rounded px-2 py-1.5 shadow-md border-2 ${borderClass} ${
                            selectedNode?.id === node.id ? 'ring-4 ring-indigo-400 ring-offset-2' : ''
                          }`}>
                            <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded"></div>
                            {hasVulnerableService && (
                              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-red-600 rounded-full flex items-center justify-center shadow-md">
                                <span className="text-white text-[8px] font-bold">!</span>
                              </div>
                            )}
                            <div className="relative text-center">
                              <div className="text-[8px] font-semibold text-white/90 uppercase tracking-wide mb-0.5">Host</div>
                              <div className="text-[11px] font-bold text-white leading-tight">{node.label}</div>
                              <div className="mt-0.5 flex items-center justify-center gap-0.5">
                                <div className={`w-1 h-1 rounded-full ${iconBg} shadow-sm`}></div>
                                <span className="text-[8px] text-white/90 font-medium">
                                  {serviceCount}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Services under host */}
                        {serviceCount > 0 && (
                          <div className="mt-1 space-y-0.5 w-full">
                            {/* Connection line to services */}
                            <div className="flex justify-center mb-1">
                              <div className="w-1 h-4 bg-gradient-to-b from-gray-500 to-gray-400 shadow-sm relative">
                                {/* Animated dot - red if any service vulnerable, green otherwise */}
                                <div className={`absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full shadow-lg traverse-dot ${
                                  hasVulnerableService ? 'bg-red-500' : 'bg-emerald-500'
                                }`}></div>
                              </div>
                            </div>
                            {serviceNodes.map((service: any, sIdx: number) => (
                              <div 
                                key={service.id || sIdx}
                                onClick={() => handleNodeClick(service)}
                                className="cursor-pointer transition-all duration-200 hover:scale-105"
                              >
                                <div className={`bg-white rounded px-1 py-0.5 border-2 ${
                                  selectedNode?.id === service.id ? 'ring-2 ring-indigo-400 ring-offset-1' : ''
                                } ${
                                  service.exploitable || service.riskScore === 'high' 
                                    ? 'border-red-400 bg-red-50' 
                                    : 'border-emerald-200 bg-emerald-50'
                                } shadow-sm`}>
                                  <div className="flex items-center justify-between gap-0.5">
                                    <div className="flex items-center gap-0.5 min-w-0">
                                      {(service.exploitable || service.riskScore === 'high') && (
                                        <span className="w-1 h-1 bg-red-500 rounded-full flex-shrink-0"></span>
                                      )}
                                      <span className="text-[8px] font-semibold text-gray-700 truncate">
                                        {service.service || service.label || 'Unknown'}
                                      </span>
                                    </div>
                                    <span className={`text-[8px] font-mono px-1 py-0.5 rounded flex-shrink-0 ${
                                      service.exploitable || service.riskScore === 'high'
                                        ? 'bg-red-600 text-white'
                                        : 'bg-emerald-500 text-white'
                                    }`}>
                                      {service.ports?.[0] || service.label?.match(/\\d+/)?.[0] || '?'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Selected Node Details Panel */}
                {selectedNode && (
                  <div ref={detailPanelRef} className="mt-8 scroll-mt-4">
                    {/* Network Overview */}
                    {selectedNode.type === 'network' && (
                      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
                        <div className="flex items-center gap-3 mb-6">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-gray-800">Network Overview</h3>
                            <button 
                              onClick={() => setSelectedNode(null)}
                              className="text-sm text-gray-500 hover:text-gray-700 transition-colors mt-1"
                            >
                              Close
                            </button>
                          </div>
                        </div>

                        <div className="inline-block px-4 py-2 bg-emerald-100 text-emerald-700 rounded-lg font-semibold mb-6">
                          {selectedNode.label}
                        </div>

                        <div className="mb-6">
                          <h4 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">Network Statistics</h4>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-sm text-gray-600 uppercase tracking-wide mb-1">Total Hosts</p>
                              <p className="text-3xl font-bold text-gray-800">
                                {parsedNetworkData?.nodes.filter(n => n.type === 'host').length || 0}
                              </p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-sm text-gray-600 uppercase tracking-wide mb-1">Active Hosts</p>
                              <p className="text-3xl font-bold text-blue-600">
                                {parsedNetworkData?.nodes.filter(n => n.type === 'host' && parsedNetworkData.nodes.some(s => (s.type === 'service' || s.type === 'port') && (s.ip === n.ip || s.id?.startsWith(n.id)))).length || 0}
                              </p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-sm text-gray-600 uppercase tracking-wide mb-1">Vulnerable</p>
                              <p className="text-3xl font-bold text-red-600">
                                {parsedNetworkData?.nodes.filter(n => n.type === 'host' && parsedNetworkData.nodes.some(s => (s.type === 'service' || s.type === 'port') && (s.ip === n.ip || s.id?.startsWith(n.id)) && (s.exploitable || s.riskScore === 'high'))).length || 0}
                              </p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-4">
                              <p className="text-sm text-gray-600 uppercase tracking-wide mb-1">Services</p>
                              <p className="text-3xl font-bold text-amber-600">
                                {parsedNetworkData?.nodes.filter(n => n.type === 'service' || n.type === 'port').length || 0}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                          <div className="flex items-start gap-3">
                            <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                              <span className="text-white text-xs font-bold">⚠</span>
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-red-700 mb-1">Security Summary</p>
                              <p className="text-sm text-red-600">
                                <span className="font-bold">Risk Level: High</span>
                              </p>
                              <p className="text-sm text-red-600 mt-1">
                                {parsedNetworkData?.nodes.filter(n => n.type === 'host' && parsedNetworkData.nodes.some(s => (s.type === 'service' || s.type === 'port') && (s.ip === n.ip || s.id?.startsWith(n.id)) && (s.exploitable || s.riskScore === 'high'))).length || 0} hosts with identified vulnerabilities
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Host/IP Details */}
                    {selectedNode.type === 'host' && (() => {
                      const hostServices = parsedNetworkData?.nodes.filter((n: any) => 
                        (n.type === 'service' || n.type === 'port') && 
                        (n.ip === selectedNode.ip || n.label?.includes(selectedNode.label) || n.id?.startsWith(selectedNode.id))
                      ) || [];
                      const vulnerableServices = hostServices.filter((s: any) => s.exploitable || s.riskScore === 'high');
                      
                      return (
                        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
                          <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                                </svg>
                              </div>
                              <div>
                                <h3 className="text-xl font-bold text-gray-800">{selectedNode.ip || selectedNode.label}</h3>
                                {vulnerableServices.length > 0 && (
                                  <span className="inline-block px-2 py-1 bg-red-500 text-white text-xs font-bold rounded mt-1">
                                    UP ⚠
                                  </span>
                                )}
                              </div>
                            </div>
                            <button 
                              onClick={() => setSelectedNode(null)}
                              className="text-gray-500 hover:text-gray-700 transition-colors"
                            >
                              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>

                          <h4 className="text-sm font-semibold text-gray-700 mb-4">Detected Services ({hostServices.length})</h4>
                          
                          <div className="space-y-3">
                            {hostServices.map((service: any, idx: number) => {
                              const isVulnerable = service.exploitable || service.riskScore === 'high';
                              const vulnCount = service.findings?.length || (isVulnerable ? (service.id.includes('443') ? 4 : 3) : 0);
                              
                              return (
                                <div 
                                  key={idx}
                                  onClick={() => handleNodeClick(service)}
                                  className={`cursor-pointer transition-all duration-200 hover:scale-[1.02] rounded-lg p-4 border-2 ${
                                    selectedNode?.id === service.id ? 'ring-2 ring-indigo-400 ring-offset-2' : ''
                                  } ${
                                    isVulnerable ? 'bg-red-50 border-red-400' : 'bg-emerald-50 border-emerald-200'
                                  }`}
                                >
                                  <div className="flex items-start justify-between">
                                    <div className="flex items-start gap-3">
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                                        isVulnerable ? 'bg-red-500' : 'bg-emerald-500'
                                      }`}>
                                        <span className="text-white text-xs font-bold">•</span>
                                      </div>
                                      <div>
                                        <p className="text-sm font-bold text-gray-800">{service.service || service.label || 'Unknown'}</p>
                                        <p className="text-xs text-gray-600 mt-1">
                                          {service.product || (service.service === 'http' ? 'mini_httpd x.x' : (service.service === 'domain' ? 'dnsmasq' : 'Unknown'))}
                                        </p>
                                        {isVulnerable && (
                                          <div className="mt-2 flex items-center gap-2">
                                            <span className="text-xs font-bold text-red-700">⚠ {vulnCount} Vulnerabilities Detected</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <span className={`px-3 py-1 rounded text-xs font-bold ${
                                      isVulnerable ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'
                                    }`}>
                                      {service.ports?.[0] || service.label?.match(/\d+/)?.[0] || '?'}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Service/Port Details */}
                    {(selectedNode.type === 'service' || selectedNode.type === 'port') && (() => {
                      const isVulnerable = selectedNode.exploitable || selectedNode.riskScore === 'high';
                      const portNumber = selectedNode.ports?.[0] || selectedNode.label?.match(/\d+/)?.[0] || '?';
                      
                      return (
                        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-md">
                          <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-bold text-gray-800">Service Details</h3>
                            <button 
                              onClick={() => {
                                // Go back to host view
                                const hostNode = parsedNetworkData?.nodes.find(n => 
                                  n.type === 'host' && (n.ip === selectedNode.ip || selectedNode.id?.startsWith(n.id))
                                );
                                if (hostNode) setSelectedNode(hostNode);
                                else setSelectedNode(null);
                              }}
                              className="text-gray-500 hover:text-gray-700 transition-colors"
                            >
                              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>

                          <div className="mb-6">
                            <span className={`inline-block px-4 py-2 rounded-lg text-lg font-bold ${
                              isVulnerable ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'
                            }`}>
                              Port {portNumber}
                            </span>
                          </div>

                          <div className="bg-gray-50 rounded-lg p-4 space-y-3 mb-6">
                            <div>
                              <span className="text-xs text-gray-600 font-semibold uppercase tracking-wide">Host IP:</span>
                              <p className="text-sm font-mono text-gray-800 mt-1">{selectedNode.ip}</p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-600 font-semibold uppercase tracking-wide">Service:</span>
                              <p className="text-sm text-gray-800 mt-1">{selectedNode.service || selectedNode.label || 'Unknown'}</p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-600 font-semibold uppercase tracking-wide">Product:</span>
                              <p className="text-sm text-gray-800 mt-1">
                                {selectedNode.product || (selectedNode.service === 'http' ? 'mini_httpd x.x' : (selectedNode.service === 'domain' ? 'dnsmasq' : 'Unknown'))}
                              </p>
                            </div>
                          </div>

                          {isVulnerable ? (
                            <div className="bg-red-50 border border-red-400 rounded-lg p-4">
                              <div className="flex items-center gap-2 mb-3">
                                <span className="text-red-700 font-bold text-sm">⚠ Vulnerable</span>
                              </div>

                              <div className="mt-4">
                                <h4 className="text-sm font-bold text-gray-800 mb-3">Vulnerability Details</h4>
                                
                                <div className="bg-red-900/10 border border-red-300 rounded-lg p-4">
                                  <h5 className="text-sm font-bold text-red-800 mb-2">HTTP SLOWLORIS CHECK</h5>
                                  
                                  <div className="space-y-2 text-sm text-gray-700">
                                    <div>
                                      <span className="font-semibold">VULNERABLE:</span>
                                      <p className="mt-1">Slowloris DOS attack</p>
                                    </div>
                                    <div>
                                      <span className="font-semibold">State:</span> LIKELY VULNERABLE
                                    </div>
                                    <div>
                                      <span className="font-semibold">IDs:</span> CVE:CVE-2007-6750
                                    </div>
                                    <div className="pt-2">
                                      <p className="text-xs leading-relaxed">
                                        Slowloris tries to keep many connections to the target web server open and hold them open as long as possible. It accomplishes this by opening connections to the target web server and sending a partial request. By doing so, it starves the http server's resources causing Denial Of Service.
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-emerald-50 border border-emerald-400 rounded-lg p-4">
                              <div className="flex items-center gap-2">
                                <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span className="text-emerald-700 font-bold text-sm">✓ Secure</span>
                              </div>
                              <p className="text-sm text-emerald-700 mt-2">No vulnerabilities detected for this service</p>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
              </>
              )}
            </div>
          )}

          {/* No Network Data Message */}
          {(!networkScan || !parsedNetworkData || parsedNetworkData.nodes.length === 0) && !isNetworkScanning && (
            <div className="p-12 flex flex-col items-center justify-center">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-10 h-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">No Network Data Available</h3>
              <p className="text-sm text-gray-600 text-center max-w-md mb-4">
                Network topology data has not been generated yet. Click the "Scan Network" button above to perform a network scan.
              </p>
            </div>
          )}
          
          {/* Loading State During Network Scan */}
          {isNetworkScanning && (
            <div className="p-12 flex flex-col items-center justify-center">
              <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mb-4">
                <svg className="animate-spin h-10 w-10 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">Network Scan in Progress</h3>
              <p className="text-sm text-gray-600 text-center max-w-md">
                Scanning network for hosts, services, and vulnerabilities. This may take a few moments...
              </p>
            </div>
          )}
        </div>
      )}

      {/* Reports Tab */}
      {!isUploading && activeTab === ("reports" as const) && (
        <div className="bg-white rounded-b-xl shadow-sm border border-t-0 border-gray-200">
          {/* Summary Section */}
          <div className="p-6 bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Summary</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Critical Issues */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-4 shadow-sm border border-red-100">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Critical Issues:</p>
                  <p className="text-3xl font-bold text-red-600">
                    {vulnerabilities.filter(v => v.severity.toUpperCase() === 'CRITICAL').length}
                  </p>
                </div>
              </div>

              {/* High Issues */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-4 shadow-sm border border-orange-100">
                <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">High Issues:</p>
                  <p className="text-3xl font-bold text-orange-600">
                    {vulnerabilities.filter(v => v.severity.toUpperCase() === 'HIGH').length}
                  </p>
                </div>
              </div>

              {/* Medium Issues */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-4 shadow-sm border border-yellow-100">
                <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Medium Issues:</p>
                  <p className="text-3xl font-bold text-yellow-600">
                    {vulnerabilities.filter(v => v.severity.toUpperCase() === 'MEDIUM').length}
                  </p>
                </div>
              </div>

              {/* Low Issues */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-4 shadow-sm border border-blue-100">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Low Issues:</p>
                  <p className="text-3xl font-bold text-blue-600">
                    {vulnerabilities.filter(v => v.severity.toUpperCase() === 'LOW').length}
                  </p>
                </div>
              </div>

              {/* Scan Date */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-4 shadow-sm border border-indigo-100">
                <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Scan Date:</p>
                  <p className="text-base font-semibold text-gray-800">
                    {new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Key Findings */}
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Key Findings</h2>
              <button
                onClick={downloadPDF}
                className="btn-secondary bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-sm flex items-center gap-2"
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

            {vulnerabilities.length > 0 ? (
              <div className="space-y-4">
                {vulnerabilities.slice(0, 10).map((v, index) => (
                  <div
                    key={index}
                    className="bg-white rounded-lg p-5 shadow-sm border-l-4"
                    style={{
                      borderLeftColor:
                        v.severity.toUpperCase() === 'CRITICAL' ? '#DC2626' :
                        v.severity.toUpperCase() === 'HIGH' ? '#EA580C' :
                        v.severity.toUpperCase() === 'MEDIUM' ? '#CA8A04' : '#0284C7'
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            v.severity.toUpperCase() === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                            v.severity.toUpperCase() === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                            v.severity.toUpperCase() === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {v.severity}
                          </span>
                          <span className="text-xs text-gray-500">Scanner: {v.scanner_name || 'Unknown'}</span>
                          {v.target_host && v.target_port && (
                            <span className="text-xs text-gray-500">
                              Target: {v.target_host}:{v.target_port}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                          {v.title || v.name}
                        </h3>
                        <p className="text-gray-600 text-sm leading-relaxed mb-3">
                          {v.description}
                        </p>
                        {v.remediation && (
                          <div className="mt-3 pt-3 border-t border-gray-100">
                            <p className="text-sm font-medium text-gray-700 mb-1">Remediation:</p>
                            <p className="text-sm text-gray-600">{v.remediation}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {vulnerabilities.length > 10 && (
                  <p className="text-gray-500 text-center text-sm mt-4">
                    Showing top 10 of {vulnerabilities.length} total vulnerabilities
                  </p>
                )}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">No vulnerabilities found</p>
            )}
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