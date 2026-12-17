import { useState, useRef, useEffect } from "react"
import { Send, RotateCcw, Square, Info } from "lucide-react"
import { cn, getInitials } from "@/shared/utils"
import { useSession } from "@/features/auth/session"
import MarkdownRenderer from "@/features/chatbot/components/MarkdownRenderer"
import {
  type StudentProfileState,
  type ChatMessage,
  type ChatResponse,
  type ChatWidgetPayload,
  CHAT_PATH,
  CHAT_STREAM_PATH,
  HEALTH_PATH,
  sanitizeErrorMessage,
  QUICK_PROMPTS,
} from "@/features/chatbot/chatService"
import { API_BASE, ApiError, apiFetch, authHeaders } from "@/shared/api/client"
import type { DegreePlanPayload } from "@/shared/domain/plan"
import DegreePlanActionCard from "@/features/chatbot/components/DegreePlanActionCard"
import ftmmCompassLogo from "@/assets/branding/logo-ftmm-compass.webp"
import ChatWidgetCard from "@/features/chatbot/components/ChatWidgetCards"

interface ApiChatErrorDetail {
  code?: string
  message?: string
}

interface ChatbotProps {
  onApplyPlan: (payload: DegreePlanPayload) => void
  onNavigate?: (page: string) => void
  messages: ChatMessage[]
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>
  profile: StudentProfileState
  onProfileChange: React.Dispatch<React.SetStateAction<StudentProfileState>>
  appliedPlanId: string | null
  onAppliedPlanIdChange: (id: string | null) => void
  onResetChat: () => void
}

export default function Chatbot({
  onApplyPlan,

  onNavigate,

  messages,

  onMessagesChange: setMessages,

  profile,

  onProfileChange: setProfile,

  appliedPlanId,

  onAppliedPlanIdChange: setAppliedPlanId,

  onResetChat,
}: ChatbotProps) {
  const { user } = useSession()
  const userInitials = getInitials(user?.full_name) || "ME"
  const [input, setInput] = useState("")

  const [showInfo, setShowInfo] = useState(false)

  const [isLoading, setIsLoading] = useState(false)

  const [backendStatus, setBackendStatus] = useState<{
    status?: string

    service?: string

    ollama_online?: boolean

    chatbot_service_online?: boolean

    chatbot_model?: string

    default_model?: string

    bonsai_online?: boolean

    generator_model?: string

    ollama?: {
      online?: boolean

      host?: string

      default_model?: string
    }
  } | null>(null)

  useEffect(() => {
    apiFetch<{
      status?: string

      service?: string

      ollama_online?: boolean

      chatbot_service_online?: boolean

      chatbot_model?: string

      default_model?: string

      bonsai_online?: boolean

      generator_model?: string
    }>(HEALTH_PATH, { signal: AbortSignal.timeout(4000) })
      .then((data) => {
        setBackendStatus({
          ...data,

          chatbot_service_online:
            data.chatbot_service_online ??
            (data.status === "healthy" ||
              data.status === "ok" ||
              data.status === "online" ||
              Boolean(data.ollama_online || data.bonsai_online)),

          chatbot_model:
            data.chatbot_model ||
            data.default_model ||
            data.generator_model ||
            "Hybrid Engine",
        })
      })

      .catch(() => {})
  }, [])

  const endOfMessagesRef = useRef<HTMLDivElement>(null)

  const abortRef = useRef<AbortController | null>(null)

  const activeAssistantIdRef = useRef<string | null>(null)

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading])

  const handleSend = async (messageText?: string) => {
    const textToSend = messageText || input

    if (!textToSend.trim() || isLoading) return

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,

      role: "user",

      content: textToSend,
    }

    const assistantMsgId = `assistant-${Date.now()}`

    const initialAssistantMessage: ChatMessage = {
      id: assistantMsgId,

      role: "assistant",

      content: "",
    }

    setMessages((prev) => [...prev, userMessage, initialAssistantMessage])

    if (!messageText) setInput("")

    setIsLoading(true)

    const controller = new AbortController()

    abortRef.current = controller

    activeAssistantIdRef.current = assistantMsgId

    const chatBody = {
      message: textToSend,

      history: messages.slice(-6).map((m) => ({
        role: m.role,

        content: m.content,
      })),

      student_profile: profile,
    }

    try {
      const streamRes = await fetch(`${API_BASE}${CHAT_STREAM_PATH}`, {
        method: "POST",

        headers: { "Content-Type": "application/json", ...authHeaders() },

        body: JSON.stringify(chatBody),

        signal: controller.signal,
      })

      if (streamRes.ok && streamRes.body) {
        const reader = streamRes.body.getReader()

        const decoder = new TextDecoder()

        let accumulatedContent = ""

        let buffer = ""

        while (true) {
          const { done, value } = await reader.read()

          if (done) break

          buffer += decoder.decode(value, { stream: true })

          const lines = buffer.split("\n")

          buffer = lines.pop() || ""

          for (const line of lines) {
            const trimmed = line.trim()

            if (!trimmed || !trimmed.startsWith("data:")) continue

            const jsonStr = trimmed.replace(/^data:\s*/, "")

            try {
              const data = JSON.parse(jsonStr) as {
                token?: string

                done?: boolean

                reply?: string

                error?: ApiChatErrorDetail

                updated_profile?: StudentProfileState

                plan_payload?: DegreePlanPayload | null

                widget_payload?: ChatWidgetPayload | null

                action_type?: string

                routing_mode?: string

                latency_ms?: number
              }

              if (data.error) {
                accumulatedContent = `**Layanan Tidak Tersedia**\n\n${sanitizeErrorMessage(data.error.message) || "Gagal memproses permintaan."}`

                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,

                          content: accumulatedContent,

                          action_type: "GENERAL",
                        }
                      : m,
                  ),
                )

                return
              }

              if (data.token) {
                accumulatedContent += data.token

                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: accumulatedContent }
                      : m,
                  ),
                )
              }

              if (data.done) {
                if (
                  data.reply &&
                  (!accumulatedContent ||
                    accumulatedContent.length < data.reply.length)
                ) {
                  accumulatedContent = data.reply
                }

                if (data.updated_profile) {
                  setProfile(data.updated_profile)
                }

                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,

                          content: accumulatedContent,

                          plan_payload: data.plan_payload,

                          widget_payload: data.widget_payload ?? null,

                          action_type: data.action_type || "GENERAL",

                          routing_mode: data.routing_mode,

                          latency_ms: data.latency_ms,
                        }
                      : m,
                  ),
                )
              }
            } catch {}
          }
        }

        return
      }

      const data = await apiFetch<ChatResponse>(CHAT_PATH, {
        method: "POST",

        body: chatBody,

        auth: true,

        signal: controller.signal,
      })

      if (data.updated_profile) setProfile(data.updated_profile)

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,

                content: data.reply,

                plan_payload: data.plan_payload,

                widget_payload: data.widget_payload ?? null,

                action_type: data.action_type,

                routing_mode: data.routing_mode,

                latency_ms: data.latency_ms,
              }
            : m,
        ),
      )
    } catch (error) {
      if (controller.signal.aborted) return

      const failed = error instanceof ApiError

      const retryNote =
        failed && (error.status === 503 || error.status === 502)
          ? "\n\n*Layanan AI sedang inisialisasi. Silakan ulangi dalam beberapa saat.*"
          : ""

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,

                content: failed
                  ? `**Layanan Tidak Tersedia (${error.status})**\n\n${error.message}${retryNote}`
                  : "**Koneksi Terputus**\n\nTidak dapat terhubung ke server FTMM Compass AI. Pastikan backend Gateway (`pnpm dev:backend`) dan kontainer Docker Chatbot (`ftmm-compass-chatbot`) telah aktif.",

                action_type: "GENERAL",
              }
            : m,
        ),
      )
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null

        activeAssistantIdRef.current = null
      }

      setIsLoading(false)
    }
  }

  const handleStop = () => {
    abortRef.current?.abort()

    const assistantId = activeAssistantIdRef.current

    if (assistantId) {
      setMessages((prev) =>
        prev.map((message) =>
          message.id === assistantId
            ? {
                ...message,

                content: message.content
                  ? `${message.content}\n\n*Dihentikan.*`
                  : "Permintaan dihentikan.",

                action_type: "GENERAL",
              }
            : message,
        ),
      )
    }

    setIsLoading(false)
  }

  const handleApplyPlanToVisualRoadmap = (
    msgId: string,

    payload: DegreePlanPayload,
  ) => {
    if (onApplyPlan) {
      onApplyPlan(payload)

      setAppliedPlanId(msgId)
    }
  }

  return (
    <div className="h-full flex flex-col bg-surface border border-border rounded-xl overflow-hidden animate-in fade-in duration-500">
      <div className="p-4 border-b border-border brand-gradient text-white flex justify-between items-center gap-2 relative overflow-hidden flex-shrink-0">
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
        <div
          aria-hidden="true"
          className="gradient-grain-overlay pointer-events-none absolute inset-0 z-[1]"
        />
        <div className="relative z-10 min-w-0">
          <div className="flex items-center gap-1">
            <h3 className="font-heading font-bold text-sm sm:text-base flex items-center gap-2 whitespace-nowrap">
              <span className="hidden sm:inline">FTMM Compass AI</span>
              <span className="sm:hidden">Compass AI</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowInfo((prev) => !prev)}
              aria-expanded={showInfo}
              aria-label="Informasi Compass AI"
              title="Informasi Compass AI"
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="hidden sm:block text-xs text-teal-light font-mono truncate">
            Academic Advisor & Study Planner Engine
          </p>
        </div>
        <div className="flex items-center gap-2.5 relative z-10">
          {backendStatus?.chatbot_service_online && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="w-2 h-2 rounded-full bg-teal animate-pulse" />
              <span className="text-xs font-mono text-white/80 whitespace-nowrap">
                <span className="sm:hidden">Live</span>
                <span className="hidden sm:inline">
                  {`Live, ${backendStatus.chatbot_model || "Hybrid Engine"}`}
                </span>
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onResetChat}
            title="Reset percakapan ke awal"
            className="flex items-center justify-center gap-1.5 min-h-9 min-w-11 px-2.5 text-xs rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white transition-colors cursor-pointer border border-white/10 focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-1 focus-visible:ring-offset-navy"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline whitespace-nowrap">
              Reset Chat
            </span>
          </button>
        </div>
      </div>
      {showInfo && (
        <div className="border-b border-border bg-teal-100/60 px-4 py-2.5">
          <p className="flex items-start justify-center gap-1.5 text-center text-xs text-muted">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700"
              aria-hidden="true"
            />
            <span>
              Rencana studi yang dihasilkan divalidasi langsung oleh aturan
              prasyarat kurikulum FTMM UNAIR.
            </span>
          </p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-background/30">
        {messages.map((msg) => {
          if (isLoading && msg.role === "assistant" && !msg.content.trim()) {
            return null
          }

          return (
            <div
              key={msg.id}
              className={cn(
                "flex gap-3 max-w-[85%] md:max-w-[75%]",

                msg.role === "user" ? "ml-auto flex-row-reverse" : "",
              )}
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-1 shadow-sm font-bold text-xs",

                  msg.role === "user"
                    ? "brand-gradient text-white"
                    : "brand-gradient text-white",
                )}
              >
                {msg.role === "user" ? (
                  userInitials
                ) : (
                  <div
                    aria-hidden="true"
                    className="h-3.5 aspect-[184/256] bg-white"
                    style={{
                      WebkitMaskImage: `url(${ftmmCompassLogo})`,
                      maskImage: `url(${ftmmCompassLogo})`,
                      WebkitMaskSize: "contain",
                      maskSize: "contain",
                      WebkitMaskPosition: "center",
                      maskPosition: "center",
                    }}
                  />
                )}
              </div>

              <div className="flex flex-col gap-2 max-w-full min-w-0">
                <div
                  className={cn(
                    "p-4 rounded-2xl text-sm leading-relaxed shadow-sm break-words",

                    msg.role === "user"
                      ? "brand-gradient text-white rounded-tr-none"
                      : "bg-surface border border-border text-foreground rounded-tl-none",
                  )}
                >
                  <MarkdownRenderer
                    content={msg.content}
                    role={msg.role === "user" ? "user" : "assistant"}
                  />
                </div>

                {msg.role === "assistant" &&
                  (msg.routing_mode || msg.latency_ms !== undefined) && (
                    <div className="flex items-center gap-2 text-[10px] text-muted font-mono px-1">
                      {msg.routing_mode && (
                        <span className="bg-navy/5 px-1.5 py-0.5 rounded border border-navy/10 text-navy font-bold">
                          Mode: {msg.routing_mode}
                        </span>
                      )}
                      {msg.latency_ms !== undefined && (
                        <span className="text-muted">
                          Latency: {Math.round(msg.latency_ms)}ms
                        </span>
                      )}
                    </div>
                  )}

                {msg.plan_payload && (
                  <DegreePlanActionCard
                    messageId={msg.id}
                    payload={msg.plan_payload}
                    isApplied={appliedPlanId === msg.id}
                    onApplyPlan={handleApplyPlanToVisualRoadmap}
                  />
                )}

                {msg.widget_payload && (
                  <ChatWidgetCard
                    widget={msg.widget_payload}
                    onNavigate={onNavigate}
                  />
                )}
              </div>
            </div>
          )
        })}

        {isLoading &&
          !messages.some(
            (msg) =>
              msg.role === "assistant" &&
              msg.id === activeAssistantIdRef.current &&
              msg.content.trim().length > 0,
          ) && (
            <div className="flex gap-3 max-w-[85%] md:max-w-[75%] animate-in fade-in duration-300">
              <div className="w-8 h-8 rounded-full brand-gradient text-white flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
                <div
                  aria-hidden="true"
                  className="h-3.5 aspect-[184/256] bg-white"
                  style={{
                    WebkitMaskImage: `url(${ftmmCompassLogo})`,
                    maskImage: `url(${ftmmCompassLogo})`,
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                  }}
                />
              </div>
              <div className="p-4 rounded-2xl bg-surface border border-border text-foreground rounded-tl-none flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse delay-150" />
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse delay-300" />
                <span className="text-xs text-muted font-mono ml-2">
                  Memproses pertanyaan Anda...
                </span>
              </div>
            </div>
          )}

        <div ref={endOfMessagesRef} />
      </div>

      {messages.length <= 2 && (
        <div className="flex flex-wrap gap-2 border-t border-border bg-background/50 px-4 py-2 sm:px-6 flex-shrink-0">
          {QUICK_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleSend(prompt)}
              className="min-h-9 w-full max-w-full rounded-full border border-border bg-surface px-4 py-2 text-left text-xs text-muted transition-all hover:border-cyan-500 hover:text-navy shadow-2xs cursor-pointer line-clamp-2 focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 sm:w-auto sm:rounded-full sm:whitespace-nowrap"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      <div className="p-4 bg-surface border-t border-border flex-shrink-0">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            placeholder="Tanya rencana studi..."
            className="w-full pl-4 pr-14 py-3 bg-background border border-border rounded-xl focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-hidden text-sm font-sans transition-all"
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={isLoading ? handleStop : () => handleSend()}
            disabled={!isLoading && !input.trim()}
            aria-label={isLoading ? "Hentikan respons" : "Kirim pesan"}
            className="absolute right-2 flex h-[34px] w-[34px] items-center justify-center bg-navy-light text-white rounded-xl hover:bg-navy disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-1"
          >
            {isLoading ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
