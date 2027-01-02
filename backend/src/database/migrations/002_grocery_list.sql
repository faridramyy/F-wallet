-- The shopping list: products to buy, and those already ticked.

CREATE TABLE f_wallet.grocery_list_items (
    user_id     varchar(128) NOT NULL,
    product_id  uuid NOT NULL,
    is_checked  boolean NOT NULL DEFAULT false,
    -- The price logged when it was ticked; empty when that was skipped.
    price_id    uuid,
    created_at  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT grocery_list_items_pkey PRIMARY KEY (user_id, product_id),

    CONSTRAINT fk_grocery_list_items_user
        FOREIGN KEY (user_id)
        REFERENCES f_wallet.users (user_id),

    CONSTRAINT fk_grocery_list_items_product
        FOREIGN KEY (user_id, product_id)
        REFERENCES f_wallet.grocery_products (user_id, product_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_grocery_list_items_price
        FOREIGN KEY (user_id, price_id)
        REFERENCES f_wallet.grocery_prices (user_id, price_id)
        ON DELETE SET NULL (price_id),

    CONSTRAINT chk_grocery_list_items_price
        CHECK (is_checked OR price_id IS NULL)
);
