
import { GoogleGenAI } from "@google/genai";
import { VEO_MODEL, IMAGE_MODEL } from "../constants";

export class GeminiService {
  // Always create a new GoogleGenAI instance right before making an API call to ensure 
  // it uses the most up-to-date API key from the user selection dialog.

  static async generateBaseFrame(imageB64: string, promptDetails: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `Refine this character based on the following direction. Create a clear, high-quality reference base frame (keyframe) for a video. Keep facial features identical but adjust lighting and style to match: ${promptDetails}. Return ONLY an image.`;
    
    try {
      const response = await ai.models.generateContent({
        model: IMAGE_MODEL,
        contents: {
          parts: [
            { inlineData: { data: imageB64, mimeType: 'image/png' } },
            { text: prompt }
          ]
        }
      });

      // Iterating through all parts to find the image part as recommended.
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          return part.inlineData.data;
        }
      }
      throw new Error("No image generated for base frame.");
    } catch (err: any) {
      console.error("Base Frame Error:", err);
      throw err;
    }
  }

  static async startVideoGeneration(imageB64: string, promptText: string, aspectRatio: '16:9' | '9:16') {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const operation = await ai.models.generateVideos({
        model: VEO_MODEL,
        prompt: promptText,
        image: {
          imageBytes: imageB64,
          mimeType: 'image/png'
        },
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: aspectRatio
        }
      });
      return operation;
    } catch (err: any) {
      console.error("Video Gen Start Error:", err);
      throw err;
    }
  }

  static async pollOperation(operation: any) {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    let currentOp = operation;
    while (!currentOp.done) {
      // Polling delay as recommended for video generation
      await new Promise(resolve => setTimeout(resolve, 8000));
      try {
        currentOp = await ai.operations.getVideosOperation({ operation: currentOp });
      } catch (err) {
        console.error("Polling error", err);
        throw err;
      }
    }
    return currentOp;
  }

  static async fetchVideoBytes(uri: string): Promise<string> {
    // You must append an API key when fetching from the download link.
    const response = await fetch(`${uri}&key=${process.env.API_KEY}`);
    if (!response.ok) throw new Error("Failed to download video data");
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  }
}
