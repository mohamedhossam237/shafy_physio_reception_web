# Center nutrition availability

The reception, center-admin, and doctor web apps read `physio_center_features/{centerId}`. The Shafy Admin app writes `nutritionEnabled` from the selected center's details. A missing document, missing flag, or unverified server read leaves the section disabled.

Merge [the feature rules fragment](physio-center-features.rules.fragment) inside `match /databases/{database}/documents` in the project's existing rules. The fragment allows a signed-in user to read this single flag by center ID. Only the existing central super-admin account with a verified email may write it. Review any overlapping wildcard rules, which can also grant access. Deploy the merged rules as part of releasing the feature.

The Arabic staple-food catalogue uses attributed [USDA FoodData Central](https://fdc.nal.usda.gov/api-guide/) SR Legacy records. Barcode lookups use [Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/v3/products/get-api-v3-product-code/) and send the barcode alone. The meal draft uses the selected portions and keeps missing nutrient values unknown. Drafts stay in page memory.
