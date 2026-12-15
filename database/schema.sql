
-- ==========================================
-- PETROL STATION MANAGEMENT SYSTEM
-- DATABASE VERSION 1
-- ==========================================

-- 1. PROFILES
-- Stores cashier and owner information

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id)
        ON DELETE CASCADE,

    full_name TEXT NOT NULL,

    role TEXT NOT NULL DEFAULT 'cashier'
        CHECK (role IN ('owner', 'cashier')),

    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- 2. SHIFTS
-- Records every cashier working shift

CREATE TABLE public.shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    cashier_id UUID NOT NULL
        REFERENCES public.profiles(id),

    shift_date DATE NOT NULL DEFAULT CURRENT_DATE,

    shift_type TEXT NOT NULL
        CHECK (shift_type IN ('morning', 'evening', 'night')),

    opening_cash NUMERIC(12,2) NOT NULL DEFAULT 0
        CHECK (opening_cash >= 0),

    opened_at TIMESTAMPTZ DEFAULT NOW(),

    closed_at TIMESTAMPTZ,

    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'closed')),

    notes TEXT
);


-- 3. EXPENSES
-- Records money going out during a shift

CREATE TABLE public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    shift_id UUID NOT NULL
        REFERENCES public.shifts(id),

    created_by UUID NOT NULL
        REFERENCES public.profiles(id),

    description TEXT NOT NULL,

    amount NUMERIC(12,2) NOT NULL
        CHECK (amount > 0),

    category TEXT NOT NULL DEFAULT 'other',

    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- 4. SHIFT CLOSINGS
-- Stores cashier end-of-shift financial reports

CREATE TABLE public.shift_closings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    shift_id UUID NOT NULL UNIQUE
        REFERENCES public.shifts(id),

    cash_sales NUMERIC(12,2) NOT NULL DEFAULT 0,

    card_sales NUMERIC(12,2) NOT NULL DEFAULT 0,

    ewallet_sales NUMERIC(12,2) NOT NULL DEFAULT 0,

    other_sales NUMERIC(12,2) NOT NULL DEFAULT 0,

    cash_paid_out NUMERIC(12,2) NOT NULL DEFAULT 0,

    expected_cash NUMERIC(12,2) NOT NULL DEFAULT 0,

    actual_cash NUMERIC(12,2) NOT NULL DEFAULT 0,

    cash_difference NUMERIC(12,2)
        GENERATED ALWAYS AS
        (actual_cash - expected_cash) STORED,

    notes TEXT,

    closed_at TIMESTAMPTZ DEFAULT NOW()
);


-- ==========================================
-- ENABLE ROW LEVEL SECURITY
-- ==========================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_closings ENABLE ROW LEVEL SECURITY;
