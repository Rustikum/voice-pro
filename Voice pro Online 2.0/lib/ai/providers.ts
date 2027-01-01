export type ProviderConfig = {
  name: string;
  apiKeyEnv: string;
  baseURL: string;
  models: string[];
};

export const PROVIDERS: ProviderConfig[] = [
  {
    name: "groq",
    apiKeyEnv: "GROQ_API_KEY",
    baseURL: "https://api.groq.com/openai/v1",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
  },
  {
    name: "nvidia",
    apiKeyEnv: "NVIDIA_API_KEY",
    baseURL: "https://integrate.api.nvidia.com/v1",
    models: ["meta/llama-3.3-70b-instruct"],
  },
  {
    name: "zai",
    apiKeyEnv: "ZAI_API_KEY",
    baseURL: "https://api.z.ai/api/paas/v4/",
    models: ["glm-4.7-flash", "glm-4.5-flash"],
  },
  {
    name: "openrouter",
    apiKeyEnv: "OPENROUTER_API_KEY",
    baseURL: "https://openrouter.ai/api/v1",
    models: ["openrouter/free"],
  },
  {
    name: "gemini",
    apiKeyEnv: "GEMINI_API_KEY",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    models: ["gemini-2.0-flash"],
  },
];