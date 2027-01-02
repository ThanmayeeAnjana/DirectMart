
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import './ProductDetail.css';

// Add product to localStorage cart
function addToCart(product, quantity) {
  const cart = JSON.parse(localStorage.getItem('cart') || '[]');

  const existing = cart.find(
    (item) => item.productId === product._id
  );

  if (existing) {
    const remainingStock = product.stock - existing.quantity;

    if (remainingStock <= 0) {
      alert(
        `You already have ${existing.quantity} ${product.name} items in your cart. ` +
        `This is the maximum available stock.`
      );
      return false;
    }

    if (quantity > remainingStock) {
      alert(
        `You already have ${existing.quantity} ${product.name} items in your cart. ` +
        `Only ${remainingStock} more can be added.`
      );
      return false;
    }

    existing.quantity += quantity;
    existing.stock = product.stock;

    // Keep product image in cart
    existing.imageUrl = product.imageUrl;
  } else {
    if (quantity > product.stock) {
      alert(
        `Only ${product.stock} units of ${product.name} are available.`
      );
      return false;
    }

    cart.push({
      productId: product._id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl,
      quantity,
    });
  }

  localStorage.setItem('cart', JSON.stringify(cart));
  return true;
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);

  // Review states
  const [reviews, setReviews] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  // Load product
  useEffect(() => {
    api
      .get(`/products/${id}`)
      .then((res) => {
        setProduct(res.data);
        setQuantity(1);
      })
      .catch((err) => {
        console.error(err);
        setError('Unable to load this product.');
      });
  }, [id]);

  // Load reviews
  useEffect(() => {
    api
      .get(`/reviews/product/${id}`)
      .then((res) => {
        setReviews(res.data);
      })
      .catch((err) => {
        console.error('Failed to load reviews:', err);
      });
  }, [id]);

  const handleQuantityChange = (value) => {
    const newQuantity = Number(value);

    if (Number.isNaN(newQuantity)) {
      return;
    }

    if (newQuantity < 1) {
      setQuantity(1);
      return;
    }

    if (product && newQuantity > product.stock) {
      setQuantity(product.stock);
      return;
    }

    setQuantity(newQuantity);
  };

  const handleAddToCart = () => {
    if (!product || product.stock <= 0) {
      return;
    }

    if (quantity < 1 || quantity > product.stock) {
      setError('Please select a valid quantity.');
      return;
    }

    const wasAdded = addToCart(product, quantity);

    if (wasAdded) {
      setError('');
      setAdded(true);
    }
  };

  const handleBuyNow = () => {
    if (!product || product.stock <= 0) {
      return;
    }

    if (quantity < 1 || quantity > product.stock) {
      setError('Please select a valid quantity.');
      return;
    }

    const wasAdded = addToCart(product, quantity);

    if (wasAdded) {
      navigate('/cart');
    }
  };

  // Submit review
  const handleReviewSubmit = async (e) => {
    e.preventDefault();

    setReviewError('');
    setReviewSuccess('');

    if (!reviewComment.trim()) {
      setReviewError('Please write a review.');
      return;
    }

    try {
      const response = await api.post(`/reviews/product/${id}`, {
        rating: reviewRating,
        comment: reviewComment,
      });

      setReviews((prevReviews) => [
        response.data,
        ...prevReviews,
      ]);

      setReviewComment('');
      setReviewRating(5);
      setReviewSuccess(
        'Your review was added successfully.'
      );
    } catch (err) {
      console.error(err);

      setReviewError(
        err.response?.data?.message ||
        'Unable to submit your review.'
      );
    }
  };

  // Calculate average rating
  const averageRating =
    reviews.length > 0
      ? (
          reviews.reduce(
            (sum, review) => sum + review.rating,
            0
          ) / reviews.length
        ).toFixed(1)
      : '0.0';

  if (error && !product) {
    return (
      <main className="product-detail-page">
        <div className="product-state">
          <div className="product-state-icon">!</div>

          <h2>Unable to load product</h2>

          <p>{error}</p>

          <button
            className="state-back-button"
            onClick={() => navigate(-1)}
          >
            ← Go Back
          </button>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="product-detail-page">
        <div className="product-state">
          <div className="product-loading-spinner"></div>

          <h2>Loading product...</h2>

          <p>
            We're getting the product details for you.
          </p>
        </div>
      </main>
    );
  }

  const outOfStock = product.stock <= 0;

  return (
    <main className="product-detail-page">
      <div className="product-detail-container">

        <button
          onClick={() => navigate(-1)}
          className="product-back-button"
        >
          ← Back to products
        </button>

        <div className="product-detail-card">

          {/* Product image */}
          <div className="product-detail-image-section">
            <div className="product-detail-image-wrapper">

              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="product-detail-image"
                />
              ) : (
                <div className="product-detail-no-image">
                  <span>🛍️</span>
                  <p>No image available</p>
                </div>
              )}

              <span
                className={`detail-stock-badge ${
                  outOfStock
                    ? 'detail-out-stock'
                    : 'detail-in-stock'
                }`}
              >
                {outOfStock
                  ? 'Out of stock'
                  : 'In stock'}
              </span>

            </div>
          </div>

          {/* Product information */}
          <div className="product-detail-info">

            <span className="product-detail-label">
              LOCAL PRODUCER
            </span>

            <h1 className="product-detail-title">
              {product.name}
            </h1>

            <div className="product-detail-price">
              ₹{product.price}
            </div>

            {/* Rating summary */}
            <div className="product-rating-summary">

              <span className="rating-stars">
                {'★'.repeat(
                  Math.round(Number(averageRating))
                )}

                {'☆'.repeat(
                  5 - Math.round(Number(averageRating))
                )}
              </span>

              <span className="rating-number">
                {averageRating}
              </span>

              <span className="rating-count">
                ({reviews.length}{' '}
                {reviews.length === 1
                  ? 'review'
                  : 'reviews'})
              </span>

            </div>

            <div className="product-divider"></div>

            <div className="product-detail-description">
              <h3>About this product</h3>

              <p>
                {product.description ||
                  'No description available for this product.'}
              </p>
            </div>

            <div className="product-meta">

              <div className="product-meta-item">
                <span className="meta-icon">📦</span>

                <div>
                  <small>Availability</small>

                  <strong
                    className={
                      outOfStock
                        ? 'meta-out-stock'
                        : 'meta-in-stock'
                    }
                  >
                    {outOfStock
                      ? 'Out of stock'
                      : `${product.stock} available`}
                  </strong>
                </div>
              </div>

              <div className="product-meta-item">
                <span className="meta-icon">👤</span>

                <div>
                  <small>Sold by</small>

                  <strong>
                    {product.sellerId?.name ||
                      'Local Producer'}
                  </strong>
                </div>
              </div>

            </div>

            {/* Contact Seller */}
            <div className="contact-seller-section">
              {product.sellerId?.phone ? (
                <a
                  href={`tel:${product.sellerId.phone}`}
                  className="contact-seller-button"
                >
                  <span>📞</span>
                  Call Seller
                </a>
              ) : (
                <p className="seller-contact-unavailable">
                  Seller contact number is not available.
                </p>
              )}
            </div>

            {!outOfStock && (
              <>
                <div className="quantity-section">

                  <label htmlFor="quantity">
                    Quantity
                  </label>

                  <div className="quantity-controls">

                    <button
                      type="button"
                      onClick={() =>
                        handleQuantityChange(quantity - 1)
                      }
                      disabled={quantity <= 1}
                      className="quantity-button"
                    >
                      −
                    </button>

                    <input
                      id="quantity"
                      type="number"
                      min="1"
                      max={product.stock}
                      value={quantity}
                      onChange={(e) =>
                        handleQuantityChange(e.target.value)
                      }
                      className="quantity-input"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        handleQuantityChange(quantity + 1)
                      }
                      disabled={
                        quantity >= product.stock
                      }
                      className="quantity-button"
                    >
                      +
                    </button>

                  </div>

                  <span className="quantity-hint">
                    Maximum {product.stock} available
                  </span>

                </div>

                {error && (
                  <div className="detail-error">
                    {error}
                  </div>
                )}

                {added && (
                  <div className="detail-success">
                    <span>✓</span>
                    Product added to your cart!
                  </div>
                )}

                <div className="product-action-buttons">

                  <button
                    onClick={handleAddToCart}
                    className="add-cart-button"
                  >
                    <span>🛒</span>
                    Add to Cart
                  </button>

                  <button
                    onClick={handleBuyNow}
                    className="buy-now-button"
                  >
                    Buy Now
                    <span>→</span>
                  </button>

                </div>
              </>
            )}

            {outOfStock && (
              <button
                disabled
                className="detail-disabled-button"
              >
                Currently unavailable
              </button>
            )}

          </div>
        </div>

        {/* Reviews section */}
        <section className="reviews-section">

          <div className="reviews-header">

            <div>
              <span className="product-detail-label">
                CUSTOMER FEEDBACK
              </span>

              <h2>Reviews & Ratings</h2>
            </div>

            <div className="reviews-summary">

              <div className="reviews-average">
                {averageRating}
              </div>

              <div>
                <div className="reviews-stars">
                  {'★'.repeat(
                    Math.round(Number(averageRating))
                  )}

                  {'☆'.repeat(
                    5 - Math.round(Number(averageRating))
                  )}
                </div>

                <span>
                  {reviews.length}{' '}
                  {reviews.length === 1
                    ? 'review'
                    : 'reviews'}
                </span>
              </div>

            </div>

          </div>

          {/* Add review form */}
          <div className="review-form-card">

            <h3>Write a Review</h3>

            <p>
              Share your experience with this product.
            </p>

            <form onSubmit={handleReviewSubmit}>

              <div className="review-rating-input">

                <label>Your Rating</label>

                <div className="review-star-buttons">

                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={
                        star <= reviewRating
                          ? 'review-star active'
                          : 'review-star'
                      }
                      onClick={() =>
                        setReviewRating(star)
                      }
                    >
                      ★
                    </button>
                  ))}

                </div>

              </div>

              <div className="review-comment-input">

                <label htmlFor="reviewComment">
                  Your Review
                </label>

                <textarea
                  id="reviewComment"
                  value={reviewComment}
                  onChange={(e) =>
                    setReviewComment(e.target.value)
                  }
                  placeholder="Write your experience with this product..."
                  rows="5"
                />

              </div>

              {reviewError && (
                <div className="review-error">
                  {reviewError}
                </div>
              )}

              {reviewSuccess && (
                <div className="review-success">
                  {reviewSuccess}
                </div>
              )}

              <button
                type="submit"
                className="review-submit-button"
              >
                Submit Review
              </button>

            </form>

          </div>

          {/* Existing reviews */}
          <div className="reviews-list">

            <h3>Customer Reviews</h3>

            {reviews.length === 0 ? (
              <div className="no-reviews">

                <div className="no-reviews-icon">
                  ⭐
                </div>

                <h4>No reviews yet</h4>

                <p>
                  Be the first customer to review
                  this product.
                </p>

              </div>
            ) : (
              reviews.map((review) => (
                <div
                  key={review._id}
                  className="review-card"
                >

                  <div className="review-card-header">

                    <div className="review-user">

                      <div className="review-avatar">
                        {review.buyer?.name
                          ?.charAt(0)
                          ?.toUpperCase() || 'U'}
                      </div>

                      <div>
                        <strong>
                          {review.buyer?.name ||
                            'Customer'}
                        </strong>

                        <small>
                          {new Date(
                            review.createdAt
                          ).toLocaleDateString()}
                        </small>
                      </div>

                    </div>

                    <div className="review-card-rating">
                      {'★'.repeat(review.rating)}
                      {'☆'.repeat(5 - review.rating)}
                    </div>

                  </div>

                  <p className="review-card-comment">
                    {review.comment}
                  </p>

                </div>
              ))
            )}

          </div>

        </section>

      </div>
    </main>
  );
}
