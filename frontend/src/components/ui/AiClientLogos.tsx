/** Crisp inline SVG brand marks for MCP clients (Claude, ChatGPT, Cursor, VS Code, MCP). */

export function ClaudeLogo({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2.2v19.6M4.8 5.8l14.4 12.4M19.2 5.8L4.8 18.2M2.6 12h18.8M6.5 3.6l11 16.8M17.5 3.6l-11 16.8"
        stroke="#D97757"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ChatGptLogo({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.55 10.004a5.416 5.416 0 0 0-.478-4.501c-1.217-2.09-3.662-3.166-6.05-2.66A5.59 5.59 0 0 0 10.831 1c-2.44 0-4.614 1.564-5.367 3.864a5.547 5.547 0 0 0-3.71 2.663c-1.225 2.086-.93 4.71.728 6.484a5.416 5.416 0 0 0 .478 4.501c1.217 2.09 3.662 3.166 6.05 2.66A5.59 5.59 0 0 0 13.199 23c2.441 0 4.615-1.564 5.368-3.864a5.547 5.547 0 0 0 3.71-2.663c1.225-2.086.93-4.71-.727-6.47ZM13.2 21.559a4.13 4.13 0 0 1-2.651-.955l.131-.075 4.401-2.507a.72.72 0 0 0 .366-.628v-6.118l1.86 1.06a.066.066 0 0 1 .036.05v5.06a4.15 4.15 0 0 1-4.143 4.113ZM4.294 17.79a4.04 4.04 0 0 1-.495-2.742l.131.078 4.402 2.506a.73.73 0 0 0 .731 0l5.371-3.059v2.118a.067.067 0 0 1-.027.056l-4.448 2.532a4.165 4.165 0 0 1-5.665-1.489ZM3.133 8.273a4.136 4.136 0 0 1 2.164-1.797v5.15a.715.715 0 0 0 .365.627l5.37 3.059-1.859 1.06a.067.067 0 0 1-.063.005l-4.447-2.532a4.084 4.084 0 0 1-1.53-5.572Zm15.272 3.5-5.371-3.059 1.859-1.059a.067.067 0 0 1 .063-.006l4.448 2.533a4.084 4.084 0 0 1-.636 7.367v-5.15a.715.715 0 0 0-.363-.626Zm1.85-2.747-.131-.078-4.402-2.507a.73.73 0 0 0-.731 0L9.62 9.5V7.382a.067.067 0 0 1 .027-.056l4.448-2.532a4.165 4.165 0 0 1 6.16 4.232Zm-11.64 3.776-1.86-1.06a.066.066 0 0 1-.036-.05v-5.06a4.157 4.157 0 0 1 6.803-3.158l-.131.075-4.401 2.507a.72.72 0 0 0-.366.628l-.009 6.118Zm1.011-2.144 2.393-1.363 2.393 1.363v2.726l-2.393 1.363-2.393-1.363v-2.726Z" />
    </svg>
  )
}

export function CursorLogo({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M12 2.5V12L20.5 7.4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 12L9.2 17.4L15.4 13.8L12 12Z" fill="currentColor" />
    </svg>
  )
}

export function VsCodeLogo({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M17.5 3.2L21 4.9V19.1L17.5 20.8L9.6 13.6L5.1 17L3 15.8V8.2L5.1 7L9.6 10.4L17.5 3.2Z"
        stroke="#007ACC"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M17.5 6.8V17.2L12.1 12L17.5 6.8Z" fill="#007ACC" />
    </svg>
  )
}

export function McpLogo({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4.5 14.5L11.2 7.8a3.2 3.2 0 0 1 4.5 4.5l-4.5 4.5m3.3-7.8l2-2a3.2 3.2 0 0 1 4.5 4.5l-5.8 5.8a1.5 1.5 0 0 0 0 2.1l.9.9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
