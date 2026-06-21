const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'moneymind_super_secret_key';

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/moneymind')
  .then(() => {
    console.log('Connected to MongoDB successfully!');
    seedDefaultTestimonials();
  })
  .catch(err => console.error('MongoDB connection error:', err));

async function seedDefaultTestimonials() {
  try {
    const count = await Testimonial.countDocuments();
    if (count === 0) {
      const systemUserId = new mongoose.Types.ObjectId("000000000000000000000000");
      const defaults = [
        {
          userId: systemUserId,
          name: "Aarav S.",
          role: "College student",
          text: "I saved ₹15,000 in 2 months — the AI tips actually work."
        },
        {
          userId: systemUserId,
          name: "Priya K.",
          role: "Freelance designer",
          text: "Finally a budget app that doesn't feel like a spreadsheet."
        },
        {
          userId: systemUserId,
          name: "Rohit M.",
          role: "Small business owner",
          text: "Manages my business + personal finances effortlessly."
        }
      ];
      await Testimonial.insertMany(defaults);
      console.log("Default testimonials seeded successfully!");
    }
  } catch (err) {
    console.error("Seeding testimonials failed:", err);
  }
}

// --- Database Schemas & Models ---

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  plan: { type: String, enum: ['free', 'pro', 'business'], default: 'free' }
});
const User = mongoose.model('User', UserSchema);

const ExpenseSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  note: { type: String, default: '' }
});
const Expense = mongoose.model('Expense', ExpenseSchema);

const IncomeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  source: { type: String, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  note: { type: String, default: '' }
});
const Income = mongoose.model('Income', IncomeSchema);

const BudgetSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  amount: { type: Number, required: true, default: 0 }
});
const Budget = mongoose.model('Budget', BudgetSchema);

const GoalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  target: { type: Number, required: true },
  current: { type: Number, required: true, default: 0 },
  targetDate: { type: String, default: '' } // YYYY-MM-DD
});
const Goal = mongoose.model('Goal', GoalSchema);

const PrefsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  currency: { type: String, default: 'INR' },
  dark: { type: Boolean, default: false },
  notifications: { type: Boolean, default: true }
});
const Prefs = mongoose.model('Prefs', PrefsSchema);

const TestimonialSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  role: { type: String, required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const Testimonial = mongoose.model('Testimonial', TestimonialSchema);

// --- Auth Middleware ---

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// --- Authentication Routes ---

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashedPassword });
    await user.save();

    // Create default preferences
    const prefs = new Prefs({ userId: user._id });
    await prefs.save();

    const token = jwt.sign({ userId: user._id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, name: user.name, email: user.email, plan: user.plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ userId: user._id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, name: user.name, email: user.email, plan: user.plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Update Profile
app.post('/api/auth/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    const emailTaken = await User.findOne({ email, _id: { $ne: userId } });
    if (emailTaken) {
      return res.status(400).json({ error: 'Email is already in use' });
    }

    const updatedUser = await User.findByIdAndUpdate(userId, { name, email }, { new: true });
    res.json({ name: updatedUser.name, email: updatedUser.email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Reset User Data
app.post('/api/auth/reset', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    await Expense.deleteMany({ userId });
    await Income.deleteMany({ userId });
    await Budget.deleteMany({ userId });
    await Goal.deleteMany({ userId });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reset data' });
  }
});

// --- Testimonial / Feedback Routes ---

// Get all public testimonials
app.get('/api/feedback/public', async (req, res) => {
  try {
    const list = await Testimonial.find().sort({ createdAt: -1 });
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch testimonials' });
  }
});

// Get user's own submitted story
app.get('/api/feedback/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const item = await Testimonial.findOne({ userId });
    res.json(item || null);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch story' });
  }
});

// Submit / update user's story
app.post('/api/feedback', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { role, text } = req.body;
    if (!role || !text) {
      return res.status(400).json({ error: 'Role and story text are required' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const item = await Testimonial.findOneAndUpdate(
      { userId },
      { name: user.name, role, text, createdAt: new Date() },
      { upsert: true, new: true }
    );
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit story' });
  }
});

// --- Bootstrapping Route ---

app.get('/api/bootstrap', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const expenses = await Expense.find({ userId });
    const incomes = await Income.find({ userId });
    const budgetObj = await Budget.findOne({ userId }) || { amount: 0 };
    const goals = await Goal.find({ userId });
    const prefs = await Prefs.findOne({ userId }) || { currency: 'INR', dark: false, notifications: true };

    res.json({
      plan: user.plan || 'free',
      expenses: expenses.map(x => ({ id: x._id, amount: x.amount, category: x.category, date: x.date, note: x.note })),
      incomes: incomes.map(x => ({ id: x._id, amount: x.amount, source: x.source, date: x.date, note: x.note })),
      budget: { amount: budgetObj.amount || 0 },
      goals: goals.map(x => ({ id: x._id, name: x.name, target: x.target, current: x.current, targetDate: x.targetDate })),
      prefs: { currency: prefs.currency, dark: prefs.dark, notifications: prefs.notifications }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load user data' });
  }
});

// --- Data Synchronization Routes ---

app.post('/api/expenses/sync', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const clientExpenses = req.body || [];

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if ((user.plan || 'free') === 'free' && clientExpenses.length > 10) {
      return res.status(403).json({ error: 'Limit reached. Upgrade to Pro to log unlimited expenses.' });
    }

    // Delete existing user expenses
    await Expense.deleteMany({ userId });

    // Insert new expenses mapping client-side 'id' or generated id
    if (clientExpenses.length > 0) {
      const expensesToInsert = clientExpenses.map(x => ({
        userId,
        amount: x.amount,
        category: x.category,
        date: x.date,
        note: x.note
      }));
      await Expense.insertMany(expensesToInsert);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to sync expenses' });
  }
});

app.post('/api/incomes/sync', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const clientIncomes = req.body || [];

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if ((user.plan || 'free') === 'free' && clientIncomes.length > 5) {
      return res.status(403).json({ error: 'Limit reached. Upgrade to Pro to log unlimited incomes.' });
    }

    // Delete existing user incomes
    await Income.deleteMany({ userId });

    // Insert new incomes
    if (clientIncomes.length > 0) {
      const incomesToInsert = clientIncomes.map(x => ({
        userId,
        amount: x.amount,
        source: x.source,
        date: x.date,
        note: x.note
      }));
      await Income.insertMany(incomesToInsert);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to sync incomes' });
  }
});

app.post('/api/budget/sync', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { amount } = req.body || { amount: 0 };

    await Budget.findOneAndUpdate(
      { userId },
      { amount },
      { upsert: true, new: true }
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to sync budget' });
  }
});

app.post('/api/goals/sync', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const clientGoals = req.body || [];

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if ((user.plan || 'free') === 'free' && clientGoals.length > 2) {
      return res.status(403).json({ error: 'Limit reached. Upgrade to Pro to create unlimited savings goals.' });
    }

    // Delete existing goals
    await Goal.deleteMany({ userId });

    // Insert new goals
    if (clientGoals.length > 0) {
      const goalsToInsert = clientGoals.map(x => ({
        userId,
        name: x.name,
        target: x.target,
        current: x.current,
        targetDate: x.targetDate
      }));
      await Goal.insertMany(goalsToInsert);
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to sync goals' });
  }
});

app.post('/api/prefs/sync', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { currency, dark, notifications } = req.body || {};

    await Prefs.findOneAndUpdate(
      { userId },
      { currency, dark, notifications },
      { upsert: true, new: true }
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to sync preferences' });
  }
});

// --- Gemini Flash AI Insights Route ---

app.get('/api/ai/insights', authenticateToken, async (req, res) => {
  const userId = req.user.userId;

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if ((user.plan || 'free') === 'free') {
      return res.json([
        {
          i: "fa-solid fa-lock",
          t: "Gemini AI Insights are locked. Upgrade to Pro/Business to unlock personalized AI budgeting advisors."
        }
      ]);
    }

    // 1. Gather all data
    const expenses = await Expense.find({ userId });
    const incomes = await Income.find({ userId });
    const budgetObj = await Budget.findOne({ userId }) || { amount: 0 };
    const goals = await Goal.find({ userId });
    const prefs = await Prefs.findOne({ userId }) || { currency: 'INR' };

    // Calculate current month statistics
    const today = new Date();
    const currentMonth = today.toISOString().slice(0, 7); // YYYY-MM
    
    const monthlyIncomes = incomes.filter(x => (x.date || '').slice(0, 7) === currentMonth);
    const monthlyExpenses = expenses.filter(x => (x.date || '').slice(0, 7) === currentMonth);

    const totalIncomeThisMonth = monthlyIncomes.reduce((s, x) => s + x.amount, 0);
    const totalExpenseThisMonth = monthlyExpenses.reduce((s, x) => s + x.amount, 0);
    const totalAllTimeIncome = incomes.reduce((s, x) => s + x.amount, 0);
    const totalAllTimeExpense = expenses.reduce((s, x) => s + x.amount, 0);
    const currentBalance = totalAllTimeIncome - totalAllTimeExpense;
    
    // Group expenses by category
    const byCategory = {};
    monthlyExpenses.forEach(x => {
      byCategory[x.category] = (byCategory[x.category] || 0) + x.amount;
    });
    
    const categoriesSummary = Object.entries(byCategory)
      .map(([cat, amt]) => `${cat}: ${prefs.currency} ${amt}`)
      .join(', ') || 'No expenses logged this month yet.';

    const goalsSummary = goals.map(x => `"${x.name}" (Target: ${x.target}, Saved: ${x.current})`).join(', ') || 'No savings goals created.';
    
    const currencySymbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
    const curSymbol = currencySymbols[prefs.currency] || prefs.currency;

    const apiKey = process.env.GEMINI_API_KEY;

    // If no API key is specified, fallback to rule-based generation to prevent 500 error
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is not set in the environment variables. Using rules-based fallback insights.");
      return res.json(getRulesBasedFallbackInsights(totalIncomeThisMonth, totalExpenseThisMonth, budgetObj.amount, byCategory, goals, curSymbol));
    }

    // 2. Build prompt for Gemini
    const prompt = `Analyze the following financial data for the current month and return exactly 3-4 key personalized financial insights.
You MUST respond with a JSON array containing objects with exactly two keys: "i" (FontAwesome 6 icon class name, e.g. "fa-solid fa-trophy" for accomplishments, "fa-solid fa-chart-line" for positive trends, "fa-solid fa-triangle-exclamation" for warnings, "fa-solid fa-lightbulb" for tips, "fa-solid fa-circle-check" for good budget status, "fa-solid fa-piggy-bank" for savings progress) and "t" (insight text).
Format all currency amounts in insights using the user's currency symbol "${curSymbol}". Keep the insights short (under 2 sentences) and highly actionable. Do not include markdown code blocks.

Data:
- User Currency: ${prefs.currency} (${curSymbol})
- Current Balance: ${curSymbol} ${currentBalance}
- Monthly Income: ${curSymbol} ${totalIncomeThisMonth}
- Monthly Expenses: ${curSymbol} ${totalExpenseThisMonth}
- Monthly Budget Set: ${curSymbol} ${budgetObj.amount}
- Category-wise Spending: ${categoriesSummary}
- Savings Goals Status: ${goalsSummary}
`;

    // 3. Request Gemini API
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status code ${response.status}`);
    }

    const responseData = await response.json();
    const responseText = responseData.candidates[0].content.parts[0].text;
    
    // Parse response
    const insights = JSON.parse(responseText);
    res.json(insights);
  } catch (err) {
    console.error('Error generating AI Insights:', err);
    // Fallback to rule-based calculations if Gemini fails
    try {
      const expenses = await Expense.find({ userId });
      const incomes = await Income.find({ userId });
      const budgetObj = await Budget.findOne({ userId }) || { amount: 0 };
      const goals = await Goal.find({ userId });
      const prefs = await Prefs.findOne({ userId }) || { currency: 'INR' };
      const currentMonth = new Date().toISOString().slice(0, 7);
      
      const monthlyIncomes = incomes.filter(x => (x.date || '').slice(0, 7) === currentMonth);
      const monthlyExpenses = expenses.filter(x => (x.date || '').slice(0, 7) === currentMonth);
      const totalIncome = monthlyIncomes.reduce((s, x) => s + x.amount, 0);
      const totalExpense = monthlyExpenses.reduce((s, x) => s + x.amount, 0);
      
      const byCategory = {};
      monthlyExpenses.forEach(x => { byCategory[x.category] = (byCategory[x.category] || 0) + x.amount; });
      
      const currencySymbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
      const curSymbol = currencySymbols[prefs.currency] || prefs.currency;

      res.json(getRulesBasedFallbackInsights(totalIncome, totalExpense, budgetObj.amount, byCategory, goals, curSymbol));
    } catch (e) {
      res.status(500).json({ error: 'Failed to generate insights' });
    }
  }
});

// Helper for rules-based insights
function getRulesBasedFallbackInsights(inc, exp, budget, byCat, goals, curSymbol) {
  const insights = [];
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];

  if (!exp && !inc) {
    insights.push({ i: 'fa-solid fa-lightbulb', t: 'Welcome! Add your first expense or income to get personalised AI insights.' });
  }
  
  if (inc > 0) {
    const rate = ((inc - exp) / inc) * 100;
    if (rate >= 30) {
      insights.push({ i: 'fa-solid fa-trophy', t: `Excellent! You're saving ${rate.toFixed(0)}% of your income this month. Keep going!` });
    } else if (rate >= 10) {
      insights.push({ i: 'fa-solid fa-chart-line', t: `You're saving ${rate.toFixed(0)}% of income. Aim for 20%+ for healthier finances.` });
    } else if (rate >= 0) {
      insights.push({ i: 'fa-solid fa-triangle-exclamation', t: `Only ${rate.toFixed(0)}% saved this month. Review discretionary spends.` });
    } else {
      insights.push({ i: 'fa-solid fa-circle-exclamation', t: `You spent more than you earned this month. Time to tighten the budget.` });
    }
  }
  
  if (budget > 0) {
    const used = (exp / budget) * 100;
    if (used >= 100) {
      insights.push({ i: 'fa-solid fa-bell', t: `Budget exceeded by ${curSymbol}${ (exp - budget).toLocaleString() }. Review categories on the Budget page.` });
    } else if (used >= 80) {
      insights.push({ i: 'fa-solid fa-gauge-high', t: `You've used ${used.toFixed(0)}% of your monthly budget. Slow down on non-essentials.` });
    } else {
      insights.push({ i: 'fa-solid fa-circle-check', t: `On track — ${used.toFixed(0)}% of budget used so far.` });
    }
  }
  
  if (topCat) {
    insights.push({ i: 'fa-solid fa-pie-chart', t: `Top spend category is ${topCat[0]} (${curSymbol}${topCat[1].toLocaleString()}). Consider setting a category sub-budget.` });
  }

  if (goals.length) {
    const near = goals.find(g => (g.current / g.target) >= 0.8 && (g.current / g.target) < 1);
    if (near) {
      insights.push({ i: 'fa-solid fa-bullseye', t: `You're close! You're ${((near.current / near.target) * 100).toFixed(0)}% to "${near.name}". Small push and it's done!` });
    }
  }

  if (!insights.length) {
    insights.push({ i: 'fa-solid fa-sparkles', t: 'Log a few transactions and we will surface smart insights here.' });
  }

  return insights.slice(0, 4);
}

// --- Payment & Subscription Routes ---

const PLANS = {
  pro: { name: 'MoneyMind Pro', price: 99, currency: 'INR' },
  business: { name: 'MoneyMind Business', price: 250, currency: 'INR' }
};

// Payment configuration
app.get('/api/payments/config', authenticateToken, (req, res) => {
  res.json({
    stripeEnabled: !!process.env.STRIPE_SECRET_KEY,
    stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    ownerUpiId: process.env.OWNER_UPI_ID || '',
    plans: PLANS
  });
});

// Create Stripe Checkout Session
app.post('/api/payments/create-checkout-session', authenticateToken, async (req, res) => {
  const { plan } = req.body;
  const userId = req.user.userId;

  if (!PLANS[plan]) {
    return res.status(400).json({ error: 'Invalid plan selected' });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(400).json({ error: 'Stripe payments are not configured' });
  }

  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const planInfo = PLANS[plan];

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: planInfo.currency.toLowerCase(),
            product_data: {
              name: planInfo.name,
              description: `Upgrade to MoneyMind ${plan.toUpperCase()} for premium features`,
            },
            unit_amount: planInfo.price * 100, // Amount in paise/cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      metadata: {
        userId,
        plan
      },
      success_url: `${req.headers.origin}/settings.html?checkout_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.origin}/settings.html`,
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error('Stripe session creation error:', err);
    res.status(500).json({ error: 'Failed to create payment session' });
  }
});

// Verify Stripe Checkout Session
app.post('/api/payments/verify-checkout', authenticateToken, async (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID is required' });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return res.status(400).json({ error: 'Stripe payments are not configured' });
  }

  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      const userId = session.metadata.userId;
      const plan = session.metadata.plan;

      const updatedUser = await User.findByIdAndUpdate(userId, { plan }, { new: true });
      res.json({ success: true, plan: updatedUser.plan });
    } else {
      res.status(400).json({ error: 'Payment has not been completed' });
    }
  } catch (err) {
    console.error('Stripe session verification error:', err);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

// Mock Upgrade for sandbox mode
app.post('/api/payments/upgrade-mock', authenticateToken, async (req, res) => {
  const { plan } = req.body;
  const userId = req.user.userId;

  if (!['free', 'pro', 'business'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid plan selected' });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(userId, { plan }, { new: true });
    res.json({ success: true, plan: updatedUser.plan });
  } catch (err) {
    console.error('Mock upgrade error:', err);
    res.status(500).json({ error: 'Failed to perform mock upgrade' });
  }
});

// Interactive AI Advisor Chat
app.post('/api/ai/chat', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if ((user.plan || 'free') === 'free') {
      return res.status(403).json({ error: 'Upgrade to Pro or Business to chat with Gemini Advisor' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.json({
        reply: "I am your MoneyMind AI Financial Advisor. Currently, the Gemini API key is not configured on the server. Please set the GEMINI_API_KEY environment variable to enable intelligent advice. In the meantime, I can simulate advice: you're doing great, focus on saving at least 20% of your income!"
      });
    }

    // Gather financial data for context
    const expenses = await Expense.find({ userId });
    const incomes = await Income.find({ userId });
    const budgetObj = await Budget.findOne({ userId }) || { amount: 0 };
    const goals = await Goal.find({ userId });
    const prefs = await Prefs.findOne({ userId }) || { currency: 'INR' };

    const curSymbol = prefs.currency === 'INR' ? '₹' : prefs.currency === 'USD' ? '$' : prefs.currency === 'EUR' ? '€' : prefs.currency === 'GBP' ? '£' : prefs.currency;

    const expenseSummary = expenses.slice(-10).map(x => `${x.date}: ${x.category} - ${curSymbol}${x.amount} (${x.note || 'no note'})`).join('\n');
    const incomeSummary = incomes.slice(-10).map(x => `${x.date}: ${x.source} - ${curSymbol}${x.amount} (${x.note || 'no note'})`).join('\n');
    const budgetSummary = `${curSymbol}${budgetObj.amount}`;
    const goalsSummary = goals.map(x => `"${x.name}" Target: ${curSymbol}${x.target}, Current: ${curSymbol}${x.current}`).join('\n');

    const contextPrompt = `You are MoneyMind AI, a friendly, professional personal finance advisor.
The user is asking: "${message}"

Below is their recent financial context:
- User Plan: ${user.plan}
- Monthly Budget: ${budgetSummary}
- Savings Goals:
${goalsSummary || 'No goals set.'}
- Recent Incomes:
${incomeSummary || 'No recent income logged.'}
- Recent Expenses:
${expenseSummary || 'No recent expenses logged.'}

Keep your advice friendly, motivating, and strictly related to personal finance. Provide a short, highly actionable reply (under 4 sentences). Use their currency symbol "${curSymbol}" in any figures. Do not include markdown code blocks.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: contextPrompt }] }]
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status code ${response.status}`);
    }

    const responseData = await response.json();
    const reply = responseData.candidates[0].content.parts[0].text.trim();
    res.json({ reply });
  } catch (err) {
    console.error('Advisor chat error:', err);
    res.status(500).json({ error: 'Failed to process advice from Gemini Advisor' });
  }
});

// --- Serve static files from root directory ---
app.use(express.static(path.join(__dirname)));

// Fallback for HTML routing (routing all undefined routes to index.html or letting browser fall back)
app.get('*', (req, res, next) => {
  // If it looks like an API route or file, pass it
  if (req.url.startsWith('/api') || req.url.includes('.')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`MoneyMind AI server running at http://localhost:${PORT}`);
});
