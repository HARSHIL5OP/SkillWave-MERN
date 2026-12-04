import { useRef, useState, useEffect } from "react";
import { Editor } from "@monaco-editor/react";
import { useLocation } from "react-router-dom";
import { executeCode } from "../api";
import { resolveBackendAssetUrl } from "../api/axiosInstance";
import { openPdfInNewTab, resolveInlinePdfPreviewUrl } from "../utils/pdfViewer";
import { useTheme } from "../context/ThemeContext";
import { LANGUAGE_VERSIONS, CODE_SNIPPETS } from "../constants";

export default function MainCodeEditor() {
  const { isDark } = useTheme();
  // Refs
  const editorRef = useRef(null);
  const containerRef = useRef(null);
  const dividerRef = useRef(null);
  
  // Router location
  const location = useLocation();
  const queryPdfUrl = new URLSearchParams(location.search).get("pdf");
  const rawPdfUrl = location.state?.pdfURL || queryPdfUrl || "";
  const pdfURL = resolveBackendAssetUrl(rawPdfUrl);

  // State management
  const [value, setValue] = useState(CODE_SNIPPETS.javascript);
  const [language, setLanguage] = useState("javascript");
  const [output, setOutput] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [isLanguageDropdownOpen, setIsLanguageDropdownOpen] = useState(false);
  const [windowSize, setWindowSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [pdfWidth, setPdfWidth] = useState(50); // Percentage width for PDF viewer
  const [pdfStatus, setPdfStatus] = useState(pdfURL ? "loading" : "idle");
  const [pdfErrorMsg, setPdfErrorMsg] = useState("");
  const [inlinePdfUrl, setInlinePdfUrl] = useState(pdfURL);
  const [showMobilePdf, setShowMobilePdf] = useState(false);

  // Verify PDF availability and resolve inline blob URL for extensionless raw PDFs
  useEffect(() => {
    if (!pdfURL) {
      setPdfStatus("idle");
      setPdfErrorMsg("");
      setInlinePdfUrl("");
      return;
    }

    let cancelled = false;
    let createdBlobUrl = null;
    const controller = new AbortController();
    setPdfStatus("loading");
    setPdfErrorMsg("");
    setInlinePdfUrl(pdfURL);

    resolveInlinePdfPreviewUrl(rawPdfUrl, controller.signal)
      .then((resolved) => {
        if (cancelled) {
          if (resolved.isBlob && resolved.url) URL.revokeObjectURL(resolved.url);
          return;
        }
        if (resolved.isBlob) {
          createdBlobUrl = resolved.url;
        }
        setInlinePdfUrl(resolved.url);
        setPdfStatus("ready");
      })
      .catch((err) => {
        if (cancelled || err.name === "AbortError") return;
        setInlinePdfUrl(pdfURL);
        setPdfStatus("ready");
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [pdfURL, rawPdfUrl]);

  // Available languages
  const languages = Object.entries(LANGUAGE_VERSIONS);

  // Track window size for responsiveness
  useEffect(() => {
    const handleResize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
      setIsMobile(window.innerWidth < 768);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (editorRef.current) {
        editorRef.current.dispose();
      }
    };
  }, []);

  // Set up drag handler for the divider
  useEffect(() => {
    if (isMobile || !pdfURL) return;

    const divider = dividerRef.current;
    if (!divider) return;

    const container = containerRef.current;
    const minWidth = 20; // Minimum PDF width percentage
    const maxWidth = 80; // Maximum PDF width percentage

    const handleMouseDown = (e) => {
      e.preventDefault();
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    };

    const handleMouseMove = (e) => {
      if (!container) return;
      
      const containerRect = container.getBoundingClientRect();
      const containerWidth = containerRect.width;
      const mouseX = e.clientX - containerRect.left;
      let newWidth = (mouseX / containerWidth) * 100;

      // Constrain within min/max bounds
      newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
      
      setPdfWidth(newWidth);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    divider.addEventListener('mousedown', handleMouseDown);
    return () => {
      divider.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isMobile, pdfURL]);

  // Editor handlers
  const onMount = (editor) => {
    editorRef.current = editor;
    editor.focus();
  };

  const onLanguageSelect = (lang) => {
    setLanguage(lang);
    setValue(CODE_SNIPPETS[lang]);
    setIsLanguageDropdownOpen(false);
  };

  // Code execution
  const runCode = async () => {
    const sourceCode = editorRef.current.getValue();
    if (!sourceCode) return;

    try {
      setIsLoading(true);
      const res = await executeCode(language, sourceCode);
      const result = res?.run;
      if (result && result.output !== undefined) {
        setOutput(String(result.output).split("\n"));
        setIsError(!!result.stderr);
      } else {
        setOutput(["No output received from execution engine."]);
      }
    } catch (error) {
      console.error(error);
      setOutput([`Error: ${error.message || "Unable to run code"}`]);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate dynamic heights for responsive layout
  const getEditorHeight = () => {
    if (isMobile) {
      return '60vh';
    }
    return '100%';
  };

  const getOutputHeight = () => {
    if (isMobile) {
      return '20vh';
    }
    return '30vh';
  };

  return (
    <div
      className="min-h-screen bg-gray-50 dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 text-gray-900 dark:text-gray-200 p-2 sm:p-4 md:p-6 transition-colors"
      ref={containerRef}
    >
      {/* Main Editor Container */}
      <div className="max-w-7xl mx-auto bg-white dark:bg-gray-800/90 backdrop-blur-sm rounded-xl shadow-lg dark:shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-700/50">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between p-3 sm:p-4 bg-gray-100 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-700/50">
          <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-purple-400 via-blue-400 to-blue-500 bg-clip-text text-transparent">
            <span className="hidden sm:inline">SkillWave</span> Code Editor
          </h1>

          {/* Language Selector */}
          <div className="relative z-20">
            <button
              onClick={() => setIsLanguageDropdownOpen(!isLanguageDropdownOpen)}
              className="flex items-center gap-2 px-3 py-1 sm:px-4 sm:py-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/80 rounded-lg transition-all border border-gray-300 dark:border-gray-700/50 text-gray-800 dark:text-gray-200"
            >
              <span className="text-sm sm:text-base">{language}</span>
              <svg
                className={`w-3 h-3 sm:w-4 sm:h-4 transition-transform ${isLanguageDropdownOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isLanguageDropdownOpen && (
              <div className="absolute right-0 mt-2 w-48 sm:w-56 bg-gray-800/95 backdrop-blur-sm rounded-lg shadow-xl z-50 border border-gray-700/50 overflow-hidden">
                {languages.map(([lang, version]) => (
                  <button
                    key={lang}
                    onClick={() => onLanguageSelect(lang)}
                    className={`w-full text-left px-3 py-2 hover:bg-gray-700/50 transition-colors flex justify-between items-center text-sm sm:text-base ${lang === language ? 'bg-gray-700/50 text-blue-400' : 'text-gray-300'
                      }`}
                  >
                    <span className="truncate">{lang}</span>
                    <span className="text-xs text-gray-400 ml-2">{version}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile PDF Toggle */}
        {pdfURL && isMobile && (
          <div className="px-3 py-2 bg-gray-900/60 border-b border-gray-700/50 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowMobilePdf((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-800 hover:bg-gray-700 text-blue-300 border border-gray-700/60 transition-colors"
            >
              {showMobilePdf ? "Hide PDF Reference" : "View PDF Reference"}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openPdfInNewTab(rawPdfUrl)}
                className="px-2.5 py-1 text-xs rounded bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700/60"
              >
                Open
              </button>
              <a
                href={pdfURL}
                download
                className="px-2.5 py-1 text-xs rounded bg-blue-600/80 hover:bg-blue-500 text-white"
              >
                Download
              </a>
            </div>
          </div>
        )}

        {pdfURL && isMobile && showMobilePdf && (
          <div className="h-[45vh] border-b border-gray-700/50 bg-gray-950/60 flex flex-col">
            {pdfStatus === "error" ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 text-center gap-3">
                <p className="text-sm text-red-400">{pdfErrorMsg || "Unable to preview PDF inline."}</p>
                <button
                  type="button"
                  onClick={() => openPdfInNewTab(rawPdfUrl)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500"
                >
                  Open PDF in New Tab
                </button>
              </div>
            ) : (
              <iframe
                src={inlinePdfUrl}
                className="w-full h-full border-0"
                title="PDF Viewer Mobile"
                onLoad={() => setPdfStatus("ready")}
                onError={() => {
                  setPdfStatus("error");
                  setPdfErrorMsg("Unable to render PDF inline in this browser.");
                }}
              />
            )}
          </div>
        )}

        {/* Editor Content */}
        <div className="flex flex-col lg:flex-row" style={{ height: isMobile ? 'auto' : `calc(${windowSize.height}px - 180px)` }}>
          {/* PDF Viewer Section (Desktop split-pane) */}
          {pdfURL && !isMobile && (
            <>
              <div
                className="hidden lg:flex flex-col bg-gray-50 dark:bg-gray-900/40"
                style={{ width: `${pdfWidth}%` }}
              >
                <div className="p-2 bg-gray-100 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700/50 flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200">PDF Reference</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPdfInNewTab(rawPdfUrl)}
                      className="px-2 py-1 text-xs rounded bg-gray-700/80 hover:bg-gray-600 text-gray-200 transition-colors"
                    >
                      Open in New Tab
                    </button>
                    <a
                      href={pdfURL}
                      download
                      className="px-2 py-1 text-xs rounded bg-blue-600/80 hover:bg-blue-500 text-white transition-colors"
                    >
                      Download
                    </a>
                  </div>
                </div>
                <div className="flex-1 overflow-hidden relative">
                  {pdfStatus === "loading" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80 z-10 text-sm text-gray-300">
                      Loading PDF reference...
                    </div>
                  )}
                  {pdfStatus === "error" ? (
                    <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                      <p className="text-sm text-red-400">
                        {pdfErrorMsg || "Unable to embed this PDF document inline."}
                      </p>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openPdfInNewTab(rawPdfUrl)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-500 text-white"
                        >
                          Open in New Tab
                        </button>
                        <a
                          href={pdfURL}
                          download
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200"
                        >
                          Download PDF
                        </a>
                      </div>
                    </div>
                  ) : (
                    <iframe
                      src={inlinePdfUrl}
                      className="w-full h-full border-0"
                      title="PDF Viewer"
                      onLoad={() => setPdfStatus("ready")}
                      onError={() => {
                        setPdfStatus("error");
                        setPdfErrorMsg("Unable to render PDF inline.");
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Divider */}
              <div
                ref={dividerRef}
                className="hidden lg:block w-1 bg-gray-700/50 hover:bg-blue-500/80 cursor-col-resize transition-colors"
              />

              {/* Code Editor Section */}
              <div
                className={`flex flex-col`}
                style={{ width: isMobile ? '100%' : `${100 - pdfWidth}%` }}
              >
                {/* Editor */}
                <div
                  className="flex-1 overflow-hidden"
                  style={{ height: getEditorHeight() }}
                >
                  <Editor
                    height="100%"
                    theme={isDark ? "vs-dark" : "light"}
                    language={language}
                    defaultValue={CODE_SNIPPETS[language]}
                    onMount={onMount}
                    value={value}
                    onChange={(value) => setValue(value)}
                    options={{
                      minimap: { enabled: false },
                      fontSize: isMobile ? 13 : 14,
                      wordWrap: 'on',
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      padding: { top: 15, bottom: 15 },
                      lineNumbersMinChars: 3,
                    }}
                  />
                </div>

                {/* Output Section */}
                <div
                  className="border-t border-gray-200 dark:border-gray-700/50 transition-all duration-300"
                  style={{ height: getOutputHeight() }}
                >
                  <div className="p-2 sm:p-3 bg-gray-100 dark:bg-gray-800/80 flex justify-between items-center">
                    <h3 className="text-sm sm:text-base font-medium text-gray-800 dark:text-gray-200">Output</h3>
                    <button
                      onClick={runCode}
                      disabled={isLoading}
                      className={`px-3 py-1 sm:px-4 sm:py-2 rounded-lg flex items-center gap-1 sm:gap-2 text-sm sm:text-base ${isLoading
                          ? 'bg-blue-700/80 cursor-not-allowed'
                          : 'bg-blue-600/90 hover:bg-blue-500/90'
                        } transition-colors`}
                    >
                      {isLoading ? (
                        <>
                          <svg className="animate-spin h-3 w-3 sm:h-4 sm:w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span>Running...</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>Run Code</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div
                    className={`p-3 font-mono text-xs sm:text-sm h-full overflow-auto ${isError ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400' : 'bg-white dark:bg-gray-900/30 text-gray-800 dark:text-gray-300'
                      }`}
                  >
                    {output ? (
                      output.map((line, i) => (
                        <div key={i} className="whitespace-pre-wrap break-words">
                          {line || <span className="opacity-50">[empty line]</span>}
                        </div>
                      ))
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-500">
                        Click "Run Code" to see the output here
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Mobile view without PDF or when no PDF URL */}
          {(!pdfURL || isMobile) && (
            <div className="w-full flex flex-col">
              {/* Editor */}
              <div
                className="flex-1 overflow-hidden"
                style={{ height: getEditorHeight() }}
              >
                <Editor
                  height="100%"
                  theme="vs-dark"
                  language={language}
                  defaultValue={CODE_SNIPPETS[language]}
                  onMount={onMount}
                  value={value}
                  onChange={(value) => setValue(value)}
                  options={{
                    minimap: { enabled: false },
                    fontSize: isMobile ? 13 : 14,
                    wordWrap: 'on',
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    padding: { top: 15, bottom: 15 },
                    lineNumbersMinChars: 3,
                  }}
                />
              </div>

              {/* Output Section */}
              <div
                className="border-t border-gray-700/50 transition-all duration-300"
                style={{ height: getOutputHeight() }}
              >
                <div className="p-2 sm:p-3 bg-gray-800/80 flex justify-between items-center">
                  <h3 className="text-sm sm:text-base font-medium">Output</h3>
                  <button
                    onClick={runCode}
                    disabled={isLoading}
                    className={`px-3 py-1 sm:px-4 sm:py-2 rounded-lg flex items-center gap-1 sm:gap-2 text-sm sm:text-base ${isLoading
                        ? 'bg-blue-700/80 cursor-not-allowed'
                        : 'bg-blue-600/90 hover:bg-blue-500/90'
                      } transition-colors`}
                  >
                    {isLoading ? (
                      <>
                        <svg className="animate-spin h-3 w-3 sm:h-4 sm:w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Running...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Run Code</span>
                      </>
                    )}
                  </button>
                </div>
                <div
                  className={`p-3 font-mono text-xs sm:text-sm h-full overflow-auto ${isError ? 'bg-red-900/20 text-red-400' : 'bg-gray-900/30 text-gray-300'
                    }`}
                >
                  {output ? (
                    output.map((line, i) => (
                      <div key={i} className="whitespace-pre-wrap break-words">
                        {line || <span className="opacity-50">[empty line]</span>}
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      Click "Run Code" to see the output here
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Status Bar */}
        <div className="flex items-center justify-between px-3 py-1 sm:px-4 sm:py-2 bg-gray-100 dark:bg-gray-900/80 text-xs text-gray-600 dark:text-gray-400/80 border-t border-gray-200 dark:border-gray-700/50">
          <div className="flex items-center gap-2 sm:gap-4">
            <span>{language}</span>
            <span>{value.split('\n').length} lines</span>
            <span>{value.length} chars</span>
          </div>
        </div>
      </div>
    </div>
  );
}