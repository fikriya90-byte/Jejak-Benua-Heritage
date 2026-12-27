export type CmsBlockType =
  | 'text'
  | 'columns'
  | 'gallery'
  | 'quote'
  | 'divider'
  | 'button'
  | 'embed';

export interface CmsColumnItem {
  id: string;
  image?: string;
  imageAlt?: string;
  imageCaption?: string;
  title?: string;
  text?: string;
  buttonText?: string;
  buttonUrl?: string;
}

export interface CmsGalleryItem {
  id: string;
  url: string;
  caption?: string;
  alt?: string;
  credit?: string;
}

export type CmsEmbedType = 'youtube' | 'maps' | 'pdf' | 'audio' | 'iframe';

export interface CmsBlock {
  id: string;
  type: CmsBlockType;
  // Text block
  tag?: 'p' | 'h1' | 'h2' | 'h3' | 'h4';
  content?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  highlightColor?: string;
  // Columns block
  columnCount?: 2 | 3;
  columns?: CmsColumnItem[];
  // Gallery block
  gallery?: CmsGalleryItem[];
  galleryLayout?: 'grid' | 'carousel';
  // Quote block
  quoteText?: string;
  quoteAuthor?: string;
  quoteRole?: string;
  // Button CTA
  buttonText?: string;
  buttonUrl?: string;
  buttonVariant?: 'primary' | 'secondary' | 'outline';
  // Embed block
  embedType?: CmsEmbedType;
  embedUrl?: string;
  embedHtml?: string;
  embedCaption?: string;
}

export type CmsPostType = 'berita' | 'arsip' | 'pengumuman';

export type CmsPublicationStatus = 'draft' | 'pending_review' | 'scheduled' | 'published';

export interface CmsPost {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  excerpt: string;
  type: CmsPostType;
  blocks: CmsBlock[];
  featuredImage?: string;
  featuredImageCaption?: string;
  featuredImageAlt?: string;
  category: string;
  tags: string[];
  authorName: string;
  authorEmail?: string;
  status: CmsPublicationStatus;
  scheduledAt?: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface CmsPostRevision {
  id: string;
  postId: string;
  title: string;
  excerpt: string;
  blocks: CmsBlock[];
  editorEmail: string;
  createdAt: string;
  note?: string;
}

export type TemplateType = 'berita' | 'arsip' | 'pengumuman';

export interface PageViewStats {
  today: number;
  total: number;
}
