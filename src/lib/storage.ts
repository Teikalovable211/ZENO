import * as DocumentPicker from "expo-document-picker";
import { supabase } from "@/lib/supabase";

const BUCKET = "registrations";

export async function pickDocument() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["image/*", "application/pdf"],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  return result.assets[0];
}

export async function uploadRegistrationDocument(
  userId: string,
  folder: string,
  fileName: string,
  uri: string,
  mimeType?: string
): Promise<{ url: string | null; error: string | null }> {
  const ext = fileName.includes(".") ? fileName.split(".").pop() : "jpg";
  const path = `${userId}/${folder}/${Date.now()}.${ext}`;

  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    const contentType = mimeType ?? blob.type ?? "application/octet-stream";

    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
      contentType,
      upsert: true,
    });

    if (error) {
      return { url: null, error: error.message };
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(BUCKET).getPublicUrl(path);

    return { url: publicUrl, error: null };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload failed";
    return { url: null, error: message };
  }
}
