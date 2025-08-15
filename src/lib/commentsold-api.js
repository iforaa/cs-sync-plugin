/**
 * CommentSold API Client for CS-Sync Plugin
 * Simplified version for plugin usage
 */

// CommentSold Product Class
export class CommentSoldProduct {
  constructor(data) {
    this.productId = data.product_id || 0;
    this.postId = data.post_id || 0;
    this.createdAt = data.created_at || 0;
    this.productName = data.product_name || "";
    this.description = data.description || "";
    this.quantity = data.quantity || 0;
    this.price = 0.0;
    this.productType = data.product_type;
    this.style = data.style;
    this.thumbnail = data.thumbnail;
    this.filename = data.filename;
    this.imageWidth = data.image_width;
    this.imageHeight = data.image_height;
    this.inventory = data.inventory || [];
    this.hasVideo = data.has_video || false;
    this.videoUrl = data.video_url;
    this.isShopTheLook = data.is_shop_the_look || false;
    this.shopTheLook = data.shop_the_look || [];
    this.liveId = data.live_id;
    this.badgeLabel = data.badge_label;
    this.strikethroughLabel = data.strikethrough_label;
    this.priceLabel = data.price_label;
    this.allowWaitlist = data.allow_waitlist || false;
    this.rawData = data;
    
    // Enhanced fields from individual product API
    this.extraMedia = data.extra_media || [];
    this.videos = data.videos || [];
    this.storeDescription = data.store_description;
    this.featuredInLive = data.featured_in_live || false;

    // Extract price from price_label if available
    this.extractPriceFromLabel();
  }

  extractPriceFromLabel() {
    if (this.priceLabel && this.price === 0.0) {
      try {
        // Extract price from label like "56!" or "$56"
        const priceStr = this.priceLabel.replace(/[$!]/g, "").trim();
        this.price = parseFloat(priceStr);
      } catch (error) {
        // Keep price as 0.0 if parsing fails
      }
    }
  }

  get createdDateTime() {
    return new Date(this.createdAt * 1000);
  }

  get imageUrl() {
    // Use extra_media if available, otherwise fallback to filename/thumbnail
    if (this.extraMedia.length > 0) {
      // Find the first non-video media item
      for (const media of this.extraMedia) {
        if (media.media_type !== "static" || !media.media_url) {
          continue;
        }
        // Skip if it's a video (has thumbnail_url but media_url doesn't end with image extension)
        const mediaUrl = media.media_url || "";
        const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
        if (
          !imageExtensions.some((ext) => mediaUrl.toLowerCase().endsWith(ext))
        ) {
          continue;
        }
        return mediaUrl;
      }
    }
    return this.filename || this.thumbnail;
  }

  get allImageUrls() {
    const mediaUrls = [];
    if (this.extraMedia.length > 0) {
      for (const media of this.extraMedia) {
        const mediaUrl = media.media_url || "";
        if (mediaUrl) {
          mediaUrls.push(mediaUrl);
        }
      }
    }
    // Fallback to filename/thumbnail if no extra_media
    if (mediaUrls.length === 0) {
      if (this.filename) {
        mediaUrls.push(this.filename);
      } else if (this.thumbnail) {
        mediaUrls.push(this.thumbnail);
      }
    }
    return mediaUrls;
  }

  get allVideoUrls() {
    const videoInfo = [];
    if (this.videos.length > 0) {
      for (const video of this.videos) {
        videoInfo.push({
          url: video.media_url || "",
          thumbnail: video.thumbnail_url || "",
          type: video.media_type || "video",
        });
      }
    }
    return videoInfo;
  }

  get isInStock() {
    return this.quantity > 0;
  }
}

// CommentSold Collection Class
export class CommentSoldCollection {
  constructor(data) {
    this.id = data.id || 0;
    this.title = data.title || "";
    this.position = data.position || 0;
    this.collectionSlug = data.collection_slug || "";
    this.image = data.image;
  }
}

// CommentSold Response Class
export class CommentSoldResponse {
  constructor(products, liveVideo, banner, total) {
    this.products = products;
    this.liveVideo = liveVideo;
    this.banner = banner;
    this.total = total || 0;
  }
}

// API Client Class
export class CommentSoldAPI {
  constructor(baseUrl = "https://api.commentsold.com/api/2.0/divas") {
    this.baseUrl = baseUrl;
    this.headers = {
      "User-Agent": "CommentSold-Plugin/1.0",
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  async getCollections() {
    const url = `${this.baseUrl}/collections`;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: this.headers,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const collections = [];

      if (Array.isArray(data)) {
        for (const collectionData of data) {
          const collection = new CommentSoldCollection(collectionData);
          collections.push(collection);
        }
      }

      return collections;
    } catch (error) {
      console.error(`Collections API request failed: ${error}`);
      return [];
    }
  }

  async getProducts(lastPostId, collectionId) {
    const url = new URL(`${this.baseUrl}/products/find`);

    if (lastPostId) {
      url.searchParams.append("last_post_id", lastPostId.toString());
    }

    if (collectionId) {
      url.searchParams.append("collection_ids", collectionId.toString());
    }

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: this.headers,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return this.parseResponse(data);
    } catch (error) {
      console.error(`API request failed: ${error}`);
      return new CommentSoldResponse([]);
    }
  }

  async getProductDetails(productId) {
    const url = `${this.baseUrl}/products/${productId}`;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: this.headers,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      // Individual product API returns array with one item
      if (Array.isArray(data) && data.length > 0) {
        return this.parseProductDetails(data[0]);
      } else {
        console.error(`Unexpected response format for product ${productId}`);
        return null;
      }
    } catch (error) {
      console.error(
        `Failed to fetch product details for ${productId}: ${error}`,
      );
      return null;
    }
  }

  parseResponse(data) {
    const products = [];

    if (data.products && Array.isArray(data.products)) {
      for (const productData of data.products) {
        const product = this.parseProduct(productData);
        products.push(product);
      }
    }

    return new CommentSoldResponse(
      products,
      data.live_video,
      data.banner,
      data.total || products.length,
    );
  }

  parseProduct(productData) {
    return new CommentSoldProduct(productData);
  }

  parseProductDetails(productData) {
    return new CommentSoldProduct(productData);
  }

  async getAllProductsFromCollection(collectionId, limit = null) {
    const allProducts = [];
    let lastPostId;

    while (true) {
      const response = await this.getProducts(lastPostId, collectionId);

      if (response.products.length === 0) {
        break;
      }

      allProducts.push(...response.products);

      // Check if we've reached the limit
      if (limit && allProducts.length >= limit) {
        return allProducts.slice(0, limit);
      }

      // Get the last post ID for pagination
      if (response.products.length > 0) {
        const lastProduct = response.products[response.products.length - 1];
        lastPostId = lastProduct.postId;
      } else {
        break;
      }

      // Safety check to avoid infinite loops
      if (response.products.length < 20) {
        break;
      }
    }

    return allProducts;
  }
}