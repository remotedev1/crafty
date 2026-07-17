export type Identifier = string;

export type Nullable<T> = T | null;

export type WithTimestamps<T> = T &
  Readonly<{
    createdAt: Date;
    updatedAt: Date;
  }>;
