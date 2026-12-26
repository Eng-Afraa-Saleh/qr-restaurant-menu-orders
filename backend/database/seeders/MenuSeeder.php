<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\MenuItem;
use Illuminate\Database\Seeder;

class MenuSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = [
            [
                'name_ar' => 'المقبلات',
                'name_en' => 'Appetizers',
                'description_ar' => 'أطباق بداية طازجة تُحضر يومياً',
                'description_en' => 'Fresh starters prepared daily',
                'sort_order' => 1,
                'items' => [
                    [
                        'name_ar' => 'حمص بالطحينة وزيت الزيتون',
                        'name_en' => 'Classic Hummus',
                        'description_ar' => 'حمص ناعم مع طحينة بلدية وزيت زيتون بكر ممتاز',
                        'description_en' => 'Silky chickpea puree with sesame tahini and extra virgin olive oil',
                        'price' => 18.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'متبل باذنجان مشوي',
                        'name_en' => 'Smoked Baba Ghanoush',
                        'description_ar' => 'باذنجان مشوي على الفحم مع الطحينة والرمان',
                        'description_en' => 'Chargrilled eggplant dip finished with pomegranate seeds',
                        'price' => 20.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'تبولة شامية',
                        'name_en' => 'Levantine Tabbouleh',
                        'description_ar' => 'بقدونس مفروم طازج مع طماطم وبرغل ناعم وعصير ليمون',
                        'description_en' => 'Fresh parsley, tomatoes, fine bulgur, and lemon dressing',
                        'price' => 19.00,
                        'is_available' => true,
                    ],
                ],
            ],
            [
                'name_ar' => 'المشويات',
                'name_en' => 'Charcoal Grills',
                'description_ar' => 'تشكيلة لحوم ودجاج متبلة ومشوية على الفحم',
                'description_en' => 'Marinated meats and chicken grilled over charcoal',
                'sort_order' => 2,
                'items' => [
                    [
                        'name_ar' => 'مشكل مشويات عائلية',
                        'name_en' => 'Mixed Grill Platter',
                        'description_ar' => 'كباب، شيش طاووق، وأوصال لحم تقدم مع الخبز والبطاطا',
                        'description_en' => 'Kebab, shish tawook, and lamb skewers with warm bread and fries',
                        'price' => 78.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'كباب لحم حلبي',
                        'name_en' => 'Aleppo Lamb Kebab',
                        'description_ar' => 'أسياخ لحم غنم مفروم مع بقدونس وتوابل شرقية',
                        'description_en' => 'Minced lamb skewers seasoned with parsley and traditional spices',
                        'price' => 54.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'شيش طاووق مشوي',
                        'name_en' => 'Grilled Shish Tawook',
                        'description_ar' => 'مكعبات صدر دجاج متبلة بالثوم والليمون والبهارات',
                        'description_en' => 'Chicken breast cubes marinated in garlic, lemon, and warm spices',
                        'price' => 46.00,
                        'is_available' => true,
                    ],
                ],
            ],
            [
                'name_ar' => 'الأطباق الرئيسية',
                'name_en' => 'Main Courses',
                'description_ar' => 'وجبات ساخنة غنية بالنكهات الأصيلة',
                'description_en' => 'Hearty hot dishes crafted with authentic flavors',
                'sort_order' => 3,
                'items' => [
                    [
                        'name_ar' => 'كبسة لحم فاخرة',
                        'name_en' => 'Royal Lamb Kabsa',
                        'description_ar' => 'أرز بسمتي مطهو بمرق اللحم والبهارات مع المكسرات',
                        'description_en' => 'Spiced basmati rice simmered with tender lamb and toasted nuts',
                        'price' => 68.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'برياني دجاج',
                        'name_en' => 'Chicken Biryani',
                        'description_ar' => 'طبقات أرز زعفراني مع دجاج متبل وصلصة الزبادي',
                        'description_en' => 'Saffron basmati rice layered with spiced chicken and cooling raita',
                        'price' => 48.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'فوتوتشيني ألفريدو بالدجاج',
                        'name_en' => 'Chicken Fettuccine Alfredo',
                        'description_ar' => 'معكرونة بصلصة الكريمة وجبن البارميزان مع دجاج مشوي',
                        'description_en' => 'Ribbon pasta tossed in creamy parmesan sauce with grilled chicken',
                        'price' => 49.00,
                        'is_available' => false,
                    ],
                ],
            ],
            [
                'name_ar' => 'المشروبات',
                'name_en' => 'Beverages',
                'description_ar' => 'عصائر طازجة ومشروبات ساخنة وباردة',
                'description_en' => 'Freshly pressed juices, hot and cold drinks',
                'sort_order' => 4,
                'items' => [
                    [
                        'name_ar' => 'عصير ليمون بالنعناع',
                        'name_en' => 'Mint Lemonade',
                        'description_ar' => 'ليمون طازج مضروب مع أوراق النعناع والثلج',
                        'description_en' => 'Freshly squeezed lemon blended with cool mint leaves',
                        'price' => 14.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'عصير برتقال طبيعي',
                        'name_en' => 'Fresh Orange Juice',
                        'description_ar' => 'معصور فورياً بدون سكر مضاف',
                        'description_en' => 'Pressed to order with no added sugar',
                        'price' => 16.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'شاي بالنعناع',
                        'name_en' => 'Hot Mint Tea',
                        'description_ar' => 'شاي أحمر مخمر مع نعناع طازج',
                        'description_en' => 'Steeped black tea with fresh mint sprigs',
                        'price' => 8.00,
                        'is_available' => true,
                    ],
                ],
            ],
            [
                'name_ar' => 'الحلويات',
                'name_en' => 'Desserts',
                'description_ar' => 'حلويات شرقية وغربية تُقدم دافئة أو باردة',
                'description_en' => 'Traditional and modern sweets served warm or chilled',
                'sort_order' => 5,
                'items' => [
                    [
                        'name_ar' => 'كنافة نابلسية ساخنة',
                        'name_en' => 'Warm Kunafa',
                        'description_ar' => 'كنافة بالجبن الذائب مع القطر والفستق الحلبي',
                        'description_en' => 'Crisp pastry layered with melted cheese, syrup, and pistachios',
                        'price' => 28.00,
                        'is_available' => true,
                    ],
                    [
                        'name_ar' => 'أم علي بالمكسرات',
                        'name_en' => 'Om Ali Bread Pudding',
                        'description_ar' => 'مخبوزة بالحليب والقشطة والمكسرات المحمصة',
                        'description_en' => 'Baked puff pastry with sweet cream and toasted nuts',
                        'price' => 24.00,
                        'is_available' => true,
                    ],
                ],
            ],
        ];

        foreach ($catalog as $categoryData) {
            $items = $categoryData['items'];
            unset($categoryData['items']);

            $category = Category::query()->firstOrCreate(
                ['name_en' => $categoryData['name_en']],
                $categoryData + ['is_active' => true]
            );

            foreach ($items as $index => $itemData) {
                MenuItem::query()->firstOrCreate(
                    [
                        'category_id' => $category->id,
                        'name_en' => $itemData['name_en'],
                    ],
                    $itemData + [
                        'sort_order' => $index + 1,
                        'image_path' => null,
                    ]
                );
            }
        }
    }
}
