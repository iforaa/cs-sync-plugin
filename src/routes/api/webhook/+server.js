import { json } from '@sveltejs/kit';

// Store received webhook events in memory (in production, use a database)
let webhookEvents = [];

export async function POST({ request }) {
  try {
    const eventData = await request.json();
    
    // Store the webhook event
    const webhookEvent = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      data: eventData,
      received_at: new Date().toISOString()
    };
    
    webhookEvents.push(webhookEvent);
    
    // Keep only last 100 events to prevent memory issues
    if (webhookEvents.length > 100) {
      webhookEvents = webhookEvents.slice(-100);
    }
    
    console.log('📨 Webhook event received:', eventData);
    
    return json({
      success: true,
      message: 'Webhook received successfully',
      event_id: webhookEvent.id
    });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return json({
      success: false,
      error: 'Failed to process webhook',
      details: error.message
    }, { status: 500 });
  }
}

export async function GET() {
  return json({
    success: true,
    events: webhookEvents,
    total: webhookEvents.length
  });
}

export async function DELETE() {
  webhookEvents = [];
  return json({
    success: true,
    message: 'All webhook events cleared'
  });
}