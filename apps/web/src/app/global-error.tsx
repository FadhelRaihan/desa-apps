"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          backgroundColor: "#ffffff",
          color: "#0f172a",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "360px",
            width: "100%",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "24px",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "16px", fontWeight: 700, margin: "0 0 8px" }}>
            Terjadi Gangguan Aplikasi
          </h1>
          <p
            style={{
              fontSize: "13px",
              color: "#475569",
              margin: "0 0 20px",
              lineHeight: 1.5,
            }}
          >
            Mohon maaf, tampilan mengalami kendala sementara. Ketuk tombol di
            bawah untuk memuat ulang.
          </p>
          <button
            type="button"
            onClick={() => {
              try {
                window.location.reload();
              } catch {
                reset();
              }
            }}
            style={{
              width: "100%",
              minHeight: "44px",
              backgroundColor: "#1d4ed8",
              color: "#ffffff",
              border: "none",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Muat Ulang Aplikasi
          </button>
        </div>
      </body>
    </html>
  );
}
