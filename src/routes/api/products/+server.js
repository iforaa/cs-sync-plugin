import { CommentSoldAPI } from '$lib/commentsold-api.js';
import { json } from '@sveltejs/kit';

export async function GET({ url }) {
  try {
    const collectionId = url.searchParams.get('collection_id');
    const limit = parseInt(url.searchParams.get('limit')) || 20;
    
    if (!collectionId) {
      return json({
        success: false,
        error: 'collection_id parameter is required'
      }, { status: 400 });
    }

    // Initialize CommentSold API client
    const api = new CommentSoldAPI();
    
    // Get products from collection
    const products = await api.getAllProductsFromCollection(collectionId, limit);
    
    // Transform products for response
    const formattedProducts = products.map(product => ({
      product_id: product.productId,
      post_id: product.postId,
      product_name: product.productName,
      description: product.description,
      price: product.price,
      price_label: product.priceLabel,
      quantity: product.quantity,
      thumbnail: product.imageUrl,
      image_urls: product.allImageUrls,
      video_urls: product.allVideoUrls,
      inventory: product.inventory,
      is_in_stock: product.isInStock,
      store_description: product.storeDescription,
      created_at: product.createdAt
    }));
    
    return json({
      success: true,
      products: formattedProducts,
      collection_id: parseInt(collectionId),
      total: formattedProducts.length,
      limited_to: limit
    });
  } catch (error) {
    console.error('Get CommentSold products error:', error);
    return json({
      success: false,
      error: 'Failed to fetch products from CommentSold',
      details: error.message
    }, { status: 500 });
  }
}