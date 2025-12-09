import { GoogleGenAI, Type } from "@google/genai";
import { JournalAnalysis } from "../types";

// Initialize the client - assumes process.env.API_KEY is available
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeJournalEntry = async (text: string): Promise<JournalAnalysis> => {
  if (!text || text.trim().length === 0) {
    throw new Error("No text provided for analysis.");
  }

  try {
    const model = "gemini-2.5-flash";
    
    const response = await ai.models.generateContent({
      model: model,
      contents: `
        Analyze the following raw transcribed journal entry. 
        1. Create a concise, engaging title.
        2. Rewrite the content to be grammatically correct, coherent, and professional while retaining the original voice ("refinedContent").
        3. Extract up to 5 relevant tags.
        4. Determine the overall mood (one word, e.g., Happy, Stressed, Productive, Reflective).
        5. Assign a sentiment score from 0 (very negative) to 100 (very positive).
        6. Extract any action items or to-dos implied in the text.

        Raw Text: "${text}"
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            refinedContent: { type: Type.STRING },
            tags: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING } 
            },
            mood: { type: Type.STRING },
            sentimentScore: { type: Type.INTEGER },
            actionItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["title", "refinedContent", "tags", "mood", "sentimentScore", "actionItems"]
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("Empty response from Gemini.");
    }

    return JSON.parse(jsonText) as JournalAnalysis;

  } catch (error) {
    console.error("Gemini Analysis Failed:", error);
    // Fallback if API fails (prevents app crash)
    return {
      title: "Untitled Entry",
      refinedContent: text,
      tags: ["Unprocessed"],
      mood: "Neutral",
      sentimentScore: 50,
      actionItems: []
    };
  }
};

export const suggestTags = async (text: string): Promise<string[]> => {
  if (!text || text.trim().length === 0) return [];

  try {
    const model = "gemini-2.5-flash";
    const response = await ai.models.generateContent({
      model: model,
      contents: `Generate 5 to 8 relevant, concise tags (keywords) for the following journal entry text. Return them as a JSON array of strings under the key "tags". Text: "${text}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) return [];
    const result = JSON.parse(jsonText);
    return result.tags || [];
  } catch (error) {
    console.error("Tag suggestion failed:", error);
    return [];
  }
};
