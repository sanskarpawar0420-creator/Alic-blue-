import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Send, BrainCircuit, ShieldAlert, TrendingUp, RefreshCw, Bot } from "lucide-react";
import { ChatMessage, Stock, Portfolio } from "../types";

interface AIAssistantPanelProps {
  selectedStock: Stock | null;
  portfolio: Portfolio;
  stocks: Stock[];
  customerName?: string;
}

export default function AIAssistantPanel({ 
  selectedStock, 
  portfolio, 
  stocks, 
  customerName = "Sanskar Pawar"
}: AIAssistantPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Hello ${customerName}! I am your AI Market Analyst grounded with live Google Search. Select any Indian stock like RELIANCE, TCS, or TATAMOTORS to analyze its sentiment & momentum in Indian Rupees (₹), or ask me to review your simulated portfolio composition and risk level.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  useEffect(() => {
    setMessages(prev => prev.map(m => {
      if (m.id === "welcome") {
        return {
          ...m,
          text: `Hello ${customerName}! I am your AI Market Analyst grounded with live Google Search. Select any Indian stock like RELIANCE, TCS, or TATAMOTORS to analyze its sentiment & momentum in Indian Rupees (₹), or ask me to review your simulated portfolio composition and risk level.`
        };
      }
      return m;
    }));
  }, [customerName]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    setErrorText(null);
    const userMessage: ChatMessage = {
      id: Math.random().toString(),
      role: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText("");
    setIsLoading(true);

    try {
      // Build simplified portfolio context
      const serializedHoldings = Object.values(portfolio.holdings).map(h => {
        const currentStock = stocks.find(s => s.symbol === h.stockSymbol);
        const currentPrice = currentStock ? currentStock.price : h.averageBuyPrice;
        const totalValue = h.quantity * currentPrice;
        const profitLoss = (currentPrice - h.averageBuyPrice) * h.quantity;
        return {
          symbol: h.stockSymbol,
          name: h.stockName,
          shares: h.quantity,
          avgBuyPrice: h.averageBuyPrice,
          currentPrice: currentPrice,
          totalValue: parseFloat(totalValue.toFixed(2)),
          profitLoss: parseFloat(profitLoss.toFixed(2))
        };
      });

      const portfolioContext = {
        availableCash: portfolio.cash,
        holdings: serializedHoldings,
        transactionCount: portfolio.transactions.length
      };

      const payload = {
        messages: [...messages, userMessage].map(m => ({
          role: m.role,
          content: m.text
        })),
        stockSymbol: selectedStock?.symbol || undefined,
        portfolioContext: textToSend.toLowerCase().includes("portfolio") ? portfolioContext : undefined
      };

      const response = await fetch("/api/analyst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server returned ${response.status}`);
      }

      const data = await response.json();
      
      const assistantMessage: ChatMessage = {
        id: Math.random().toString(),
        role: "assistant",
        text: data.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err: any) {
      console.error("Failed to query API client:", err);
      setErrorText(err.message || "Something went wrong. Ensure GEMINI_API_KEY is configured.");
    } finally {
      setIsLoading(false);
    }
  };

  const executeTemplatePrompt = (promptText: string) => {
    handleSendMessage(promptText);
  };

  return (
    <div id="ai-analyst" className="bg-[#181a20] border border-[#1e2329] rounded flex flex-col h-full shadow-2xl relative min-h-[480px]">
      {/* Header */}
      <div className="bg-[#1e2329]/40 border-b border-[#1e2329] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-[#00c087]/10 rounded text-[#00c087]">
            <Bot size={16} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide font-sans">AI Stock Analyst</h3>
            <p className="text-[10px] text-[#848e9c] flex items-center gap-1 mt-0.5 font-sans">
              <span className="w-1.5 h-1.5 bg-[#00c087] rounded-full animate-pulse"></span>
              Live Google Search Grounding
            </p>
          </div>
        </div>
        <div className="text-[10px] bg-[#2b2f36] px-2 py-0.5 rounded text-[#eaecef] flex items-center gap-1 font-mono">
          <BrainCircuit size={11} className="text-[#00c087]" />
          GEMINI-3.5
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded px-3.5 py-2 text-xs leading-normal ${
              msg.role === "user"
                ? "bg-[#00c087] text-black font-semibold rounded-br-none"
                : "bg-[#2b2f36] text-[#eaecef] rounded-bl-none border border-[#1e2329]"
            }`}>
              {/* Message text parsing */}
              <div className="space-y-1.5 leading-relaxed whitespace-pre-wrap text-[11px] font-sans">
                {msg.text.split("\n").map((line, idx) => {
                  let parsedLine = line;
                  // Bullets
                  if (parsedLine.startsWith("* ") || parsedLine.startsWith("- ")) {
                    return (
                      <div key={idx} className="flex gap-1 ml-1 mt-0.5">
                        <span className={msg.role === "user" ? "text-black font-bold" : "text-[#00c087]"}>•</span>
                        <span>{parsedLine.replace(/^[\*\-]\s+/, "")}</span>
                      </div>
                    );
                  }
                  // Bold markdown replacement
                  if (parsedLine.includes("**")) {
                    const parts = parsedLine.split("**");
                    return (
                      <p key={idx}>
                        {parts.map((p, pIdx) => pIdx % 2 === 1 ? <strong key={pIdx} className={msg.role === "user" ? "text-black font-bold" : "text-white font-semibold"}>{p}</strong> : p)}
                      </p>
                    );
                  }
                  return <p key={idx}>{parsedLine}</p>;
                })}
              </div>
              <div className={`text-[8px] mt-1.5 font-mono text-right ${msg.role === "user" ? "text-black/70" : "text-[#848e9c]"}`}>
                {msg.timestamp}
              </div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-[#2b2f36] border border-[#1e2329] rounded px-4 py-3 text-xs text-[#eaecef] w-[240px]">
              <div className="flex items-center gap-1.5 py-1">
                <RefreshCw size={12} className="animate-spin text-[#00c087]" />
                <span className="font-semibold text-[11px] text-[#eaecef] animate-pulse font-sans">Running Research Agent...</span>
              </div>
              <div className="h-1 w-full bg-[#1e2329] rounded overflow-hidden mt-1.5">
                <div className="h-full bg-[#00c087] animate-[pulse_1s_infinite]" style={{ width: '70%' }}></div>
              </div>
            </div>
          </div>
        )}

        {errorText && (
          <div className="p-3 bg-red-950/20 border border-red-900/30 rounded flex gap-2">
            <ShieldAlert size={15} className="text-[#f84960] shrink-0 mt-0.5" />
            <div className="text-[10px] text-[#eaecef]">
              <p className="font-bold text-[#f84960]">Analyst Inactive</p>
              <p className="mt-0.5 text-[#848e9c]">{errorText}</p>
              <p className="mt-1 text-[#848e9c]">Please set up your <strong className="text-[#eaecef]">GEMINI_API_KEY</strong> inside client parameters.</p>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Suggested Template Queries */}
      <div className="px-3 py-2 bg-[#181a20]/90 border-t border-[#1e2329] overflow-x-auto whitespace-nowrap scrollbar-none flex gap-1.5 font-sans">
        {selectedStock && (
          <>
            <button
              onClick={() => executeTemplatePrompt(`Analyze current consensus, support lines, news, and technical metrics for selected stock ${selectedStock.symbol} (${selectedStock.name})`)}
              className="px-2 py-1 bg-[#2b2f36] hover:bg-[#2b2f36]/80 text-[10px] font-medium rounded text-[#eaecef] transition shrink-0 flex items-center gap-1 cursor-pointer font-sans"
            >
              <TrendingUp size={10} className="text-[#00c087]" />
              Analyze {selectedStock.symbol}
            </button>
            <button
              onClick={() => executeTemplatePrompt(`What are recent key catalysts, target prices, or earnings events for ${selectedStock.symbol}?`)}
              className="px-2 py-1 bg-[#2b2f36] hover:bg-[#2b2f36]/80 text-[10px] font-medium rounded text-[#eaecef] transition shrink-0 flex items-center gap-1 cursor-pointer font-sans font-bold"
            >
              <Sparkles size={10} className="text-yellow-400 font-bold" />
              {selectedStock.symbol} Catalysts
            </button>
          </>
        )}
        <button
          onClick={() => executeTemplatePrompt("Evaluate my simulated portfolio diversification, top stock risks, and potential rebalancing strategies.")}
          className="px-2 py-1 bg-[#2b2f36] hover:bg-[#2b2f36]/80 text-[10px] font-medium rounded text-[#eaecef] transition shrink-0 flex items-center gap-1 cursor-pointer font-sans"
        >
          <BrainCircuit size={10} className="text-purple-400" />
          Assess Holdings
        </button>
      </div>

      {/* Form Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage(inputText);
        }}
        className="p-3 bg-[#181a20] border-t border-[#1e2329] flex gap-2 font-sans"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={selectedStock ? `Ask about ${selectedStock.symbol} or stock tips...` : "Type target ticker, news, questions..."}
          className="flex-1 bg-[#0b0e11] border border-[#1e2329] text-[#eaecef] rounded px-3 py-1.5 text-xs focus:ring-1 focus:ring-[#00c087] focus:outline-none placeholder-[#848e9c]"
          disabled={isLoading}
        />
        <button
          type="submit"
          className="p-2 bg-[#00c087] hover:bg-[#00c087]/90 disabled:bg-[#2b2f36] text-black font-semibold rounded transition cursor-pointer"
          disabled={!inputText.trim() || isLoading}
        >
          <Send size={13} className="text-black" />
        </button>
      </form>
    </div>
  );
}
