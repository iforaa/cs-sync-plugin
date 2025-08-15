import { CommentSoldAPI } from '$lib/commentsold-api.js';
import { json } from '@sveltejs/kit';

export async function GET() {
  try {
    // Initialize CommentSold API client
    const api = new CommentSoldAPI();
    
    // Fetch collections from CommentSold
    const collections = await api.getCollections();
    
    // Transform collections for response
    const formattedCollections = collections.map(collection => ({
      id: collection.id,
      title: collection.title,
      position: collection.position,
      collectionSlug: collection.collectionSlug,
      image: collection.image
    }));
    
    return json({
      success: true,
      collections: formattedCollections,
      total: formattedCollections.length
    });
  } catch (error) {
    console.error('Get CommentSold collections error:', error);
    return json({
      success: false,
      error: 'Failed to fetch collections from CommentSold',
      details: error.message
    }, { status: 500 });
  }
}