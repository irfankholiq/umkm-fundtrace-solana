import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiAssistant } from "@/components/app/ai-assistant";
import { api } from "@/lib/data/store";

const ragAskMock = vi.fn();

vi.mock("@/lib/rag/server-functions", () => ({
  ragAsk: (...args: unknown[]) => ragAskMock(...args),
}));

describe("AiAssistant UI", () => {
  beforeEach(() => {
    ragAskMock.mockReset();
    Element.prototype.scrollIntoView = vi.fn();
    api.login("admin@demo.id", "demo123");
  });

  it("renders chat input, welcome message, and suggested questions", () => {
    render(<AiAssistant />);

    expect(
      screen.getByPlaceholderText(/Ketik pertanyaan Anda/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Halo! Saya AI Assistant UMKM Fund Trace/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Bagaimana mekanisme penyaluran dana UMKM?" }),
    ).toBeInTheDocument();
  });

  it("sends a suggested question and displays AI answer with source reference", async () => {
    ragAskMock.mockResolvedValueOnce({
      answer: "Dana disalurkan dari Admin ke UMKM melalui transaksi ALOKASI.",
      hasContext: true,
      sources: [
        {
          docName: "panduan-sistem-umkm-fund-trace.txt",
          docCategory: "panduan",
          page: 1,
          score: 0.91,
          excerpt: "Admin mengalokasikan jumlah dana tertentu kepada UMKM...",
        },
      ],
    });

    render(<AiAssistant />);

    fireEvent.click(
      screen.getByRole("button", { name: "Bagaimana mekanisme penyaluran dana UMKM?" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText("Dana disalurkan dari Admin ke UMKM melalui transaksi ALOKASI."),
      ).toBeInTheDocument();
    });

    expect(ragAskMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Lihat 1 sumber referensi/i)).toBeInTheDocument();
  });
});
