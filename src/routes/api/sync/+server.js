import { CommentSoldAPI } from "$lib/commentsold-api.js";
import { json } from "@sveltejs/kit";

// Configuration
const BETTERCALLSOLD_API_BASE = "https://bettercallsold.vercel.app//api";

export async function POST({ request }) {
  try {
    const syncSettings = await request.json();

    // Validate sync settings
    const {
      selectedCollections = [],
      maxProducts = 50,
      includeImages = true,
      includeInventory = true,
      syncMode = "update", // 'replace' or 'update'
      betterCallSoldApiUrl = BETTERCALLSOLD_API_BASE,
    } = syncSettings;

    if (selectedCollections.length === 0) {
      return json(
        {
          success: false,
          error: "At least one collection must be selected",
        },
        { status: 400 },
      );
    }

    console.log("Starting CommentSold sync with settings:", syncSettings);

    // Initialize CommentSold API client
    const api = new CommentSoldAPI();

    // Stats tracking
    let imported = 0;
    let updated = 0;
    let errors = 0;
    const errorMessages = [];
    const logs = [];

    // Helper function to add logs
    function addLog(message, type = "info") {
      const logEntry = {
        timestamp: new Date().toISOString(),
        message,
        type,
      };
      logs.push(logEntry);
      console.log(`[${type.toUpperCase()}] ${message}`);
    }

    addLog("🚀 Starting CommentSold sync via plugin", "info");
    addLog(
      `📋 Configuration: ${maxProducts} max products, ${selectedCollections.length} collections`,
      "info",
    );
    addLog(`🔗 Target BetterCallSold API: ${betterCallSoldApiUrl}`, "info");
    addLog(
      `⚙️ Options: Images=${includeImages}, Inventory=${includeInventory}, Mode=${syncMode}`,
      "info",
    );

    // Process each selected collection
    for (const collectionId of selectedCollections) {
      try {
        addLog(`📂 Processing collection ${collectionId}...`, "info");

        // Get collection details first
        const collections = await api.getCollections();
        const csCollection = collections.find((c) => c.id === collectionId);

        if (!csCollection) {
          addLog(`⚠️ Collection ${collectionId} not found`, "warning");
          continue;
        }

        // Create/update collection in BetterCallSold
        addLog(
          `🔄 Creating/updating collection: ${csCollection.title}`,
          "info",
        );

        const collectionResponse = await fetch(
          `${betterCallSoldApiUrl}/collections`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name: csCollection.title,
              description: `Imported from CommentSold (ID: ${csCollection.id})`,
              image_url: csCollection.image || null,
              sort_order: csCollection.position || 0,
            }),
          },
        );

        if (!collectionResponse.ok) {
          const errorText = await collectionResponse.text();
          addLog(
            `❌ Failed to create/update collection: ${csCollection.title}`,
            "error",
          );
          addLog(
            `   📄 Error details: ${collectionResponse.status} ${collectionResponse.statusText}`,
            "error",
          );
          addLog(`   💬 Response: ${errorText}`, "error");
          errors++;
          continue;
        }

        const collectionResult = await collectionResponse.json();
        const betterCallSoldCollectionId = collectionResult.data?.id;

        if (!betterCallSoldCollectionId) {
          addLog(`❌ No collection ID returned from BetterCallSold`, "error");
          errors++;
          continue;
        }

        addLog(
          `✅ Collection created/updated: ${csCollection.title} (ID: ${betterCallSoldCollectionId})`,
          "success",
        );

        // Get products from this collection
        const products = await api.getAllProductsFromCollection(
          collectionId,
          Math.floor(maxProducts / selectedCollections.length),
        );

        addLog(
          `📦 Found ${products.length} products in collection ${collectionId}`,
          "success",
        );

        // Process each product
        for (const product of products) {
          try {
            addLog(
              `🔍 Processing product: ${product.productName} (ID: ${product.productId})`,
              "info",
            );

            // Get detailed product information
            const detailedProduct = await api.getProductDetails(
              product.productId,
            );
            if (!detailedProduct) {
              addLog(
                `⚠️ Could not fetch details for product ${product.productId}`,
                "warning",
              );
              errors++;
              continue;
            }

            // Prepare product data for BetterCallSold
            const productData = {
              name: detailedProduct.productName,
              description:
                detailedProduct.description ||
                detailedProduct.storeDescription ||
                "",
              price: detailedProduct.price || 0,
              status: detailedProduct.isInStock ? "active" : "draft",
              external_id: detailedProduct.productId.toString(),
              collection_id: betterCallSoldCollectionId,
            };

            // Include image URLs for BetterCallSold to process
            if (
              includeImages &&
              detailedProduct.allImageUrls &&
              detailedProduct.allImageUrls.length > 0
            ) {
              productData.image_urls = detailedProduct.allImageUrls;
              addLog(
                `📸 Sending ${detailedProduct.allImageUrls.length} image URLs for processing`,
                "info",
              );
            }

            // Include inventory data
            if (
              includeInventory &&
              detailedProduct.inventory &&
              detailedProduct.inventory.length > 0
            ) {
              productData.inventory_data = detailedProduct.inventory.map(
                (item) => ({
                  quantity: item.quantity || 0,
                  color: item.color || "",
                  size: item.size || "",
                  price: item.price || detailedProduct.price || 0,
                  sku: item.sku || "",
                }),
              );
            } else if (includeInventory && detailedProduct.quantity > 0) {
              productData.inventory_data = [
                {
                  quantity: detailedProduct.quantity,
                  color: "",
                  size: "",
                  price: detailedProduct.price || 0,
                  sku: "",
                },
              ];
            }

            // Send to BetterCallSold
            const productResponse = await fetch(
              `${betterCallSoldApiUrl}/products`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(productData),
              },
            );

            if (productResponse.ok) {
              const productResult = await productResponse.json();
              const productId = productResult.data?.id;

              if (productResult.created) {
                imported++;
                addLog(
                  `➕ Imported new product: ${detailedProduct.productName} (ID: ${productId})`,
                  "success",
                );
              } else {
                updated++;
                addLog(
                  `🔄 Updated existing product: ${detailedProduct.productName} (ID: ${productId})`,
                  "success",
                );
              }

              // Log additional product details
              if (productData.image_urls && productData.image_urls.length > 0) {
                addLog(
                  `   📸 Processed ${productData.image_urls.length} images`,
                  "info",
                );
              }
              if (
                productData.inventory_data &&
                productData.inventory_data.length > 0
              ) {
                addLog(
                  `   📦 Included ${productData.inventory_data.length} inventory variants`,
                  "info",
                );
              }

              // Create inventory records via BetterCallSold inventory API
              if (
                includeInventory &&
                productId &&
                detailedProduct.inventory &&
                detailedProduct.inventory.length > 0
              ) {
                try {
                  // Map CommentSold inventory to BetterCallSold format
                  const inventoryItems = detailedProduct.inventory.map(
                    (item, index) => ({
                      quantity: parseInt(item.quantity) || 0,
                      variant_combination: {
                        ...(item.color && item.color !== ""
                          ? { color: item.color }
                          : {}),
                        ...(item.size && item.size !== ""
                          ? { size: item.size }
                          : {}),
                      },
                      price:
                        parseFloat(item.price) || detailedProduct.price || 0,
                      sku: item.sku || "",
                      position: index + 1,
                    }),
                  );

                  const inventoryResponse = await fetch(
                    `${betterCallSoldApiUrl}/inventory`,
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        product_id: productId,
                        inventory_items: inventoryItems,
                      }),
                    },
                  );

                  if (inventoryResponse.ok) {
                    const inventoryResult = await inventoryResponse.json();
                    addLog(
                      `📦 Created ${inventoryResult.created_records} inventory records for ${detailedProduct.productName}`,
                      "success",
                    );
                  } else {
                    const inventoryError = await inventoryResponse.text();
                    addLog(
                      `⚠️ Failed to create inventory for ${detailedProduct.productName}: ${inventoryError}`,
                      "warning",
                    );
                  }
                } catch (inventoryError) {
                  addLog(
                    `❌ Error creating inventory for ${detailedProduct.productName}: ${inventoryError.message}`,
                    "error",
                  );
                }
              } else if (
                includeInventory &&
                productId &&
                detailedProduct.quantity > 0
              ) {
                // Handle simple products with just total quantity
                try {
                  const inventoryResponse = await fetch(
                    `${betterCallSoldApiUrl}/inventory`,
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        product_id: productId,
                        quantity: detailedProduct.quantity,
                        price: detailedProduct.price || 0,
                      }),
                    },
                  );

                  if (inventoryResponse.ok) {
                    const inventoryResult = await inventoryResponse.json();
                    addLog(
                      `📦 Created ${inventoryResult.created_records} inventory record for ${detailedProduct.productName}`,
                      "success",
                    );
                  } else {
                    const inventoryError = await inventoryResponse.text();
                    addLog(
                      `⚠️ Failed to create simple inventory for ${detailedProduct.productName}: ${inventoryError}`,
                      "warning",
                    );
                  }
                } catch (inventoryError) {
                  addLog(
                    `❌ Error creating simple inventory for ${detailedProduct.productName}: ${inventoryError.message}`,
                    "error",
                  );
                }
              }
            } else {
              const errorText = await productResponse.text();
              addLog(
                `❌ Failed to sync product ${detailedProduct.productName}`,
                "error",
              );
              addLog(
                `   📄 Error details: ${productResponse.status} ${productResponse.statusText}`,
                "error",
              );
              addLog(`   💬 Response: ${errorText}`, "error");
              errors++;
              errorMessages.push(
                `Product ${detailedProduct.productName}: ${productResponse.status} ${errorText}`,
              );
            }
          } catch (productError) {
            addLog(
              `❌ Error processing product ${product.productId}: ${productError.message}`,
              "error",
            );
            errors++;
            errorMessages.push(
              `Product ${product.productId}: ${productError.message}`,
            );
          }
        }
      } catch (collectionError) {
        addLog(
          `❌ Error processing collection ${collectionId}: ${collectionError.message}`,
          "error",
        );
        errors++;
        errorMessages.push(
          `Collection ${collectionId}: ${collectionError.message}`,
        );
      }
    }

    addLog("🏁 Sync process completed", "info");
    addLog(
      `📊 Final results: ${imported} imported, ${updated} updated, ${errors} errors`,
      "success",
    );

    const results = {
      success: true,
      imported,
      updated,
      errors,
      errorMessages: errorMessages.slice(0, 10), // Limit error messages
      total: imported + updated,
      collections_processed: selectedCollections.length,
      settings: syncSettings,
      logs: logs,
    };

    return json(results);
  } catch (error) {
    console.error("CommentSold sync error:", error);
    return json(
      {
        success: false,
        error: `Sync failed: ${error.message}`,
        details: error.stack,
      },
      { status: 500 },
    );
  }
}
