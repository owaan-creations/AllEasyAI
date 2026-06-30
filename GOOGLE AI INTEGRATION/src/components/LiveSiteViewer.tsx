import { useState } from "react";
import { Laptop, Tablet, Phone, ExternalLink, Globe, Sparkles, RefreshCw } from "lucide-react";
import { HostedSite } from "../types";

interface LiveSiteViewerProps {
  deployedSite: HostedSite | null;
}

export default function LiveSiteViewer({ deployedSite }: LiveSiteViewerProps) {
  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [iframeKey, setIframeKey] = useState(0);

  if (!deployedSite) {
    return (
      <div id="site-viewer-empty" className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 text-center text-slate-500">
        <Globe size={40} className="mx-auto text-slate-600 mb-3" />
        <p className="text-sm font-medium">Step 4: Live Hosted Website Preview</p>
        <p className="text-xs mt-1 text-slate-600">Please host/deploy the website in Step 3 to see the active preview.</p>
      </div>
    );
  }

  const getViewportWidth = () => {
    switch (viewportMode) {
      case "mobile":
        return "max-w-[375px]";
      case "tablet":
        return "max-w-[768px]";
      default:
        return "max-w-full";
    }
  };

  const reloadIframe = () => {
    setIframeKey((prev) => prev + 1);
  };

  return (
    <div id="site-viewer-panel" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <Globe size={80} className="text-emerald-400" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-4 mb-6 gap-4">
        <div>
          <h2 id="site-viewer-title" className="text-xl font-semibold text-white flex items-center gap-2">
            <Globe className="text-emerald-400" size={20} />
            Step 4: Live Hosted Site Preview
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">
            Interacts with the live hosted web environment served directly from the simulated Firestore node.
          </p>
        </div>

        {/* Viewport Width Selectors */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 self-start">
          <button
            id="view-desktop-btn"
            onClick={() => setViewportMode("desktop")}
            className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold ${viewportMode === "desktop" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"}`}
            title="Desktop View"
          >
            <Laptop size={14} />
            Desktop
          </button>
          <button
            id="view-tablet-btn"
            onClick={() => setViewportMode("tablet")}
            className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold ${viewportMode === "tablet" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"}`}
            title="Tablet View"
          >
            <Tablet size={14} />
            Tablet
          </button>
          <button
            id="view-mobile-btn"
            onClick={() => setViewportMode("mobile")}
            className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold ${viewportMode === "mobile" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"}`}
            title="Mobile View"
          >
            <Phone size={14} />
            Mobile
          </button>
        </div>
      </div>

      {/* Address Bar */}
      <div id="site-address-bar" className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 mb-4 flex items-center justify-between gap-3 font-mono text-xs text-slate-300">
        <div className="flex items-center gap-2 overflow-hidden flex-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0 animate-pulse"></span>
          <span className="text-slate-500">https://cloud-pages.live</span>
          <span className="text-emerald-400 truncate">{deployedSite.urlPath}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="reload-preview-btn"
            onClick={reloadIframe}
            className="text-slate-400 hover:text-slate-200 p-1 hover:bg-slate-900 rounded transition-colors"
            title="Refresh Frame"
          >
            <RefreshCw size={13} />
          </button>
          <a
            id="open-new-tab-btn"
            href={`data:text/html;charset=utf-8,${encodeURIComponent(deployedSite.html)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-slate-200 p-1 hover:bg-slate-900 rounded transition-colors"
            title="Open Fullscreen Raw"
          >
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* Live Iframe Sandbox Container */}
      <div id="iframe-viewport-container" className="bg-slate-950 border border-slate-850 rounded-xl overflow-hidden aspect-video relative flex justify-center items-stretch transition-all duration-300">
        <iframe
          key={iframeKey}
          id="preview-iframe"
          title={`Preview of ${deployedSite.businessName}`}
          srcDoc={deployedSite.html}
          sandbox="allow-scripts allow-popups"
          className={`w-full bg-white shadow-xl transition-all duration-300 ${getViewportWidth()}`}
        />
      </div>

      <div className="mt-4 flex items-start gap-2.5 bg-emerald-950/20 border border-emerald-900/40 p-3 rounded-lg">
        <Sparkles size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" />
        <p className="text-[11px] text-slate-400">
          This preview sandbox renders inside a secured `srcDoc` viewport. Clicking phone or WhatsApp triggers will open real browser handlers for maximum authenticity.
        </p>
      </div>
    </div>
  );
}
