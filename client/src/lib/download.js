import { api } from "./api";

// Downloads a purchased design file through the authenticated API and saves it
export async function downloadDesignFile(designId, file) {
  const { data } = await api.get(`/api/designs/${designId}/files/${file._id}`, { responseType: "blob" });
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
