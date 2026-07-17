export type ImageKitAsset = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  fileType?: string;
  mime?: string;
  width?: number;
  height?: number;
  size?: number;
  createdAt?: string;
  tags?: readonly string[];
  synced: boolean;
}>;

export type MediaListResponse = Readonly<{
  assets: readonly ImageKitAsset[];
  configured: boolean;
  message?: string;
}>;
