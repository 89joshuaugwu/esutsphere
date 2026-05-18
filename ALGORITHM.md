# ESUTSphere Algorithms

This document explains the core data flows and rendering algorithms used in ESUTSphere for the primary content types: Feeds, Blogs, and Uploads.

## 1. The Feed System

### How Feeds are Created
1. **Trigger:** A user clicks the "Create Post" floating action button (or the composer on the Feed page).
2. **Input:** The user types content, optionally selects a category, adds tags, or uploads a single image.
3. **Database Write:** The `FeedComposer` component submits a request that uses `addDoc` to create a new document in the `feed` collection in Firestore. 
4. **Data Structure:** The document contains:
   - `authorId`, `authorName`, `authorUsername`, `authorAvatar`
   - `content`, `category`, `tags`, `imageUrl`
   - Interaction counters initialized to zero: `likesCount`, `commentsCount`, `viewCount`, `bookmarksCount`
   - `createdAt` timestamp (used for chronological sorting).

### How Feeds are Rendered (The Algorithm)
1. **Chronological Infinite Scroll:** The `FeedPage` component queries the `feed` collection using `orderBy("createdAt", "desc")` and limits the result to the 10 most recent posts.
2. **Real-time Interactions:** As posts are rendered via the `FeedPost` component, `FeedPost` independently queries the `reactions` and `bookmarks` collections to see if the *current logged-in user* has liked or bookmarked that specific post. This allows accurate active states.
3. **Pagination:** When the user scrolls to the bottom of the screen, an `IntersectionObserver` triggers the `fetchPosts` function again, this time passing `startAfter(lastDoc)` to fetch the next 10 posts, seamlessly appending them to the UI without reloading.
4. **Commenting:** Comments are stored in a subcollection `feed/{feedId}/comments`. The `FeedPost` listens to this subcollection via `onSnapshot` when the user opens the comment drawer, ensuring real-time syncing.

---

## 2. The Blog System

### How Blogs are Created
1. **Trigger:** A user with appropriate permissions navigates to the Blog Writer (`/blog/write`).
2. **Editor:** The user inputs a Title, Category, Cover Image, and writes rich-text content using the TipTap editor.
3. **Slug Generation:** Upon submission, the title is sanitized and transformed into a URL-friendly string (e.g., "My First Post" -> "my-first-post"). This is saved as the `slug` field.
4. **Database Write:** A new document is added to the `posts` collection (note: blogs use the `posts` collection, while feeds use `feed`). It saves the `slug`, `content` (as HTML string), `excerpt`, `readingTimeMinutes`, and author metadata.

### How Blogs are Rendered (The Algorithm)
1. **Listing Page (`/blog`):** Fetches the latest published documents from the `posts` collection ordered by `publishedAt`. 
2. **Detailed View (`/blog/[slug]`):** 
   - When a user clicks a blog card, they are taken to `/blog/slug-name`.
   - The Next.js page extracts `params.slug` from the URL.
   - It executes a Firestore query: `query(collection(db, "posts"), where("slug", "==", slug), limit(1))`.
   - If a match is found, the blog is rendered. 
   - A `viewCount` increment is immediately triggered.
3. **Reactions & Comments:** Exactly like the Feed, the Blog detailed page queries the `reactions`, `bookmarks`, and the `posts/{postId}/comments` subcollection to provide interactive, real-time engagement.

---

## 3. The Upload (Library) System

### How Documents are Created
1. **Trigger:** A user clicks the "Upload Document" button in the Library.
2. **Modal Processing (`UploadModal.tsx`):**
   - The user fills out course metadata (Title, Course Code, Level, Department, Type).
   - They attach one or more files.
   - Using `Promise.all`, the files are uploaded in parallel to **Cloudinary**, generating an array of secure URLs.
3. **Database Write:** The document is saved to the `documents` collection. It saves the `fileUrl` (primary file) and `fileUrls` (array of all files), along with an `isMultiImage` boolean flag to signify carousel-type documents.

### How Documents are Rendered (The Algorithm)
1. **Listing Page (`/library`):** Fetches the `documents` collection. It supports advanced filtering based on the metadata (Course Level, Department, Type).
2. **Preview View (`/library/[docId]`):** 
   - Based on the document's `fileUrl`, the previewer intelligently decides how to render the content.
   - **PDFs:** Uses `react-pdf` to parse the file and render an interactive multi-page viewer.
   - **Multi-Image Uploads:** If `isMultiImage` is true, it maps through the `fileUrls` array, rendering all uploaded images vertically with overlay download buttons.
   - **Standard Images:** Renders a standard `<img>` tag.
   - **Office Docs (Word, PPT):** Embeds the Google Docs Viewer iframe for browser-native rendering.
