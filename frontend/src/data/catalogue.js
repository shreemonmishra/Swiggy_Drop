export const categories = [
  { name: 'Biryani', emoji: '🍛', image: 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=240&q=80' },
  { name: 'Pizza', emoji: '🍕', image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=240&q=80' },
  { name: 'Burgers', emoji: '🍔', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=240&q=80' },
  { name: 'Chinese', emoji: '🥡', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=240&q=80' },
  { name: 'South Indian', emoji: '🥞', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=240&q=80' },
  { name: 'North Indian', emoji: '🫓', image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=240&q=80' },
  { name: 'Cakes', emoji: '🍰', image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=240&q=80' },
  { name: 'Ice Cream', emoji: '🍨', image: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=240&q=80' },
  { name: 'Rolls', emoji: '🌯', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=240&q=80' },
  { name: 'Desserts', emoji: '🍮', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=240&q=80' }
]

const images = {
  biryani: 'https://images.unsplash.com/photo-1563379091339-03246963d51a?auto=format&fit=crop&w=900&q=85',
  pizza: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=85',
  burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85',
  ramen: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=85',
  thali: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=900&q=85',
  dosa: 'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=900&q=85',
  cake: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85',
  salad: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85'
}

export const restaurants = [
  { id: 'r1', name: 'The Yellow Bowl', cuisines: ['North Indian', 'Biryani'], rating: 4.6, reviews: 1280, deliveryTime: 28, priceForTwo: 550, area: 'Indiranagar', offer: '50% OFF up to ₹100', image: images.thali, veg: false, promoted: true, tags: ['Bestseller', 'Fast delivery'], description: 'Comforting North Indian plates with a modern Bengaluru twist.', menu: [
    { id: 'f1', name: 'Smoked Paneer Tikka', category: 'Starters', price: 289, rating: 4.7, veg: true, description: 'Tandoor-charred paneer, mint crema and pickled onions.', image: images.thali, bestseller: true },
    { id: 'f2', name: 'Lucknowi Chicken Biryani', category: 'Biryani', price: 349, rating: 4.8, veg: false, description: 'Long-grain basmati, slow-cooked chicken and saffron.', image: images.biryani, bestseller: true },
    { id: 'f3', name: 'Dal Makhani', category: 'Main Course', price: 249, rating: 4.5, veg: true, description: 'Overnight black lentils finished with cultured butter.', image: images.thali },
    { id: 'f4', name: 'Garlic Naan', category: 'Main Course', price: 89, rating: 4.4, veg: true, description: 'Tandoor-baked, brushed with garlic butter.', image: images.thali },
    { id: 'f5', name: 'Gulab Jamun', category: 'Desserts', price: 129, rating: 4.6, veg: true, description: 'Warm khoya dumplings with cardamom syrup.', image: images.cake }
  ] },
  { id: 'r2', name: 'Crust & Craft', cuisines: ['Pizza', 'Italian'], rating: 4.4, reviews: 894, deliveryTime: 32, priceForTwo: 700, area: 'Koramangala', offer: '20% OFF up to ₹150', image: images.pizza, veg: false, promoted: true, tags: ['Wood-fired'], description: 'Hand-stretched sourdough pizzas from a tiny neighbourhood oven.', menu: [
    { id: 'f6', name: 'Truffle Mushroom Pizza', category: 'Recommended', price: 449, rating: 4.8, veg: true, description: 'Wild mushrooms, truffle oil, mozzarella and thyme.', image: images.pizza, bestseller: true },
    { id: 'f7', name: 'Spicy Chicken Pesto', category: 'Pizza', price: 499, rating: 4.6, veg: false, description: 'Pesto, roasted chicken, jalapeño and fresh basil.', image: images.pizza },
    { id: 'f8', name: 'Garlic Knots', category: 'Starters', price: 179, rating: 4.3, veg: true, description: 'Soft knots tossed in garlic butter and parmesan.', image: images.pizza }
  ] },
  { id: 'r3', name: 'Burger Assembly', cuisines: ['Burgers', 'American'], rating: 4.5, reviews: 1630, deliveryTime: 24, priceForTwo: 450, area: 'HSR Layout', offer: 'Free delivery', image: images.burger, veg: false, tags: ['Fast delivery'], description: 'Big, messy, thoughtfully built burgers and crispy sides.', menu: [
    { id: 'f9', name: 'Assembly Classic', category: 'Recommended', price: 279, rating: 4.7, veg: false, description: 'Smash patty, aged cheddar, pickles and house sauce.', image: images.burger, bestseller: true },
    { id: 'f10', name: 'Crispy Corn Burger', category: 'Burgers', price: 239, rating: 4.4, veg: true, description: 'Crunchy corn patty, slaw and smoky chipotle mayo.', image: images.burger },
    { id: 'f11', name: 'Sea Salt Fries', category: 'Starters', price: 129, rating: 4.5, veg: true, description: 'Skin-on fries with house seasoning.', image: images.burger }
  ] },
  { id: 'r4', name: 'Nori House', cuisines: ['Chinese', 'Asian'], rating: 4.3, reviews: 728, deliveryTime: 35, priceForTwo: 650, area: 'Whitefield', offer: '₹100 OFF above ₹499', image: images.ramen, veg: false, tags: ['New on Crumbly'], description: 'Bright bowls, hand-folded dumplings and wok-tossed comfort.', menu: [
    { id: 'f12', name: 'Chilli Oil Dumplings', category: 'Starters', price: 269, rating: 4.6, veg: true, description: 'Silky vegetable dumplings, chilli crisp and scallions.', image: images.ramen, bestseller: true },
    { id: 'f13', name: 'Miso Ramen', category: 'Main Course', price: 379, rating: 4.5, veg: true, description: 'Creamy miso broth, noodles, corn and bok choy.', image: images.ramen },
    { id: 'f14', name: 'Wok Fried Rice', category: 'Main Course', price: 299, rating: 4.2, veg: false, description: 'Smoky wok rice with egg, vegetables and sesame.', image: images.ramen }
  ] },
  { id: 'r5', name: 'Filter & Co.', cuisines: ['South Indian', 'Beverages'], rating: 4.7, reviews: 2104, deliveryTime: 19, priceForTwo: 350, area: 'Jayanagar', offer: '10% OFF up to ₹75', image: images.dosa, veg: true, promoted: true, tags: ['Pure veg', 'Fast delivery'], description: 'Crisp dosas, strong filter coffee and all-day breakfast.', menu: [
    { id: 'f15', name: 'Ghee Podi Dosa', category: 'Recommended', price: 219, rating: 4.9, veg: true, description: 'Paper-crisp dosa, ghee podi and coconut chutney.', image: images.dosa, bestseller: true },
    { id: 'f16', name: 'Mysore Masala Dosa', category: 'South Indian', price: 199, rating: 4.7, veg: true, description: 'Red chutney, potato palya and a crisp finish.', image: images.dosa },
    { id: 'f17', name: 'Filter Coffee', category: 'Beverages', price: 89, rating: 4.8, veg: true, description: 'Slow-brewed, frothy and served strong.', image: images.dosa }
  ] },
  { id: 'r6', name: 'Sugar Rush Studio', cuisines: ['Desserts', 'Cakes'], rating: 4.6, reviews: 510, deliveryTime: 27, priceForTwo: 500, area: 'Bellandur', offer: 'Buy 1 get 1 free', image: images.cake, veg: true, tags: ['Sweet tooth'], description: 'Small-batch cakes, warm cookies and celebratory slices.', menu: [
    { id: 'f18', name: 'Dark Chocolate Bento', category: 'Recommended', price: 299, rating: 4.8, veg: true, description: 'Fudge sponge, Belgian chocolate ganache and flakes.', image: images.cake, bestseller: true },
    { id: 'f19', name: 'Salted Caramel Cookie', category: 'Desserts', price: 119, rating: 4.6, veg: true, description: 'Chewy centre, crisp edge and flaky sea salt.', image: images.cake },
    { id: 'f20', name: 'Berry Cream Jar', category: 'Desserts', price: 249, rating: 4.5, veg: true, description: 'Vanilla sponge, berry compote and whipped cream.', image: images.cake }
  ] }
]

export const offers = [
  { code: 'CRUMB100', title: 'A little off the top', detail: 'Flat ₹100 off on orders above ₹499', color: 'peach' },
  { code: 'FIRSTBITE', title: 'Your first bite is on us', detail: '20% off up to ₹150 for new guests', color: 'lavender' },
  { code: 'WEEKEND', title: 'Weekend mood, sorted', detail: 'Free delivery on select restaurants', color: 'mint' }
]
