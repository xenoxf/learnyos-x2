/**
 * UploadService - Handles file uploads
 */
import { backendProxyUrl, browserAuthHeaders } from "@/lib/backendApi";

export const uploadService = {
  async uploadImage(file: File): Promise<{ url: string; markdown: string; filename: string }> {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(backendProxyUrl("/upload/image"), {
      method: "POST",
      headers: browserAuthHeaders(),
      body: formData,
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Upload failed");
    return res.json();
  },

  async uploadImages(files: File[]): Promise<{ url: string; markdown: string; filename: string }[]> {
    const formData = new FormData();
    files.forEach(f => formData.append("files", f));

    const res = await fetch(backendProxyUrl("/upload/images"), {
      method: "POST",
      headers: browserAuthHeaders(),
      body: formData,
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Upload failed");
    return res.json();
  },
};
