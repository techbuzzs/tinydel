export const shareChannels = ["x", "linkedin", "whatsapp", "facebook", "telegram", "reddit", "copy", "native", "postcard"] as const;
export type ShareChannel = typeof shareChannels[number];
