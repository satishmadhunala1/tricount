import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  TrendingUp,
  Users,
  CreditCard,
  Bell,
  Award,
  MessageSquare,
  ArrowUpRight,
  ChevronDown,
  Filter,
  Search,
  X,
  Edit,
  Trash2,
  Eye,
  Share2,
  Download,
} from "lucide-react";
import Header from "../components/Layouts/Header";
import Footer from "../components/Layouts/Footer";
import "../App.css";
import axios from "axios";
import { jsPDF } from "jspdf";

const ExpenseTracker = () => {
  const [isMobile, setIsMobile] = useState(false);
  const [activeTab, setActiveTab] = useState("expenses");
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOption, setFilterOption] = useState("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false); // New state for dropdown
  const [newMemberName, setNewMemberName] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [members, setMembers] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    amount: "",
    currency: "INR",
    paidBy: "You",
    splitType: "equally",
    participants: [],
    customSplits: {},
    category: "food & dining",
  });

  // Categories for reports and expense form - use lowercase for filter values
  const categories = [
    { name: "Food & Dining", value: "food & dining", icon: "🍕" },
    { name: "Transportation", value: "transportation", icon: "🚗" },
    { name: "Entertainment", value: "entertainment", icon: "🎭" },
    { name: "Accommodation", value: "accommodation", icon: "🏨" },
    { name: "Shopping", value: "shopping", icon: "🛍️" },
    { name: "Activities", value: "activities", icon: "🤿" },
  ];

  // Fetch expenses and members on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [expensesRes, membersRes] = await Promise.all([
          axios.get("https://superapploginbackend.onrender.com/api/expenses"),
          axios.get("https://superapploginbackend.onrender.com/api/members"),
        ]);
        console.log("Fetched expenses:", expensesRes.data); // Debug log
        setExpenses(expensesRes.data);
        setMembers(membersRes.data);
        setFormData((prev) => ({
          ...prev,
          participants: membersRes.data.map((m) => m.name),
        }));
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkIsMobile();
    window.addEventListener("resize", checkIsMobile);
    return () => window.removeEventListener("resize", checkIsMobile);
  }, []);

  // Log filterOption changes for debugging
  useEffect(() => {
    console.log("Filter option changed to:", filterOption);
  }, [filterOption]);

  // Calculate totals
  const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const yourExpenses = expenses
    .filter((expense) => expense.paidBy === "You")
    .reduce((sum, expense) => sum + expense.amount, 0);
  const yourShare = expenses.reduce((sum, expense) => {
    if (expense.paidBy === "You") {
      return (
        sum + (expense.amount - expense.amount / expense.participants.length)
      );
    } else if (expense.participants.includes("You")) {
      return sum - expense.amount / expense.participants.length;
    }
    return sum;
  }, 0);

  const formatCurrency = (amount, currency = "INR") => {
    const absAmount = Math.abs(amount);
    if (currency === "INR") {
      return `₹${absAmount.toFixed(2)}`;
    }
    return `$${absAmount.toFixed(2)}`;
  };

  const formatBalance = (amount, currency = "INR") => {
    if (amount < 0) {
      if (currency === "INR") {
        return `-₹${Math.abs(amount).toFixed(2)}`;
      }
      return `-$${Math.abs(amount).toFixed(2)}`;
    }
    if (currency === "INR") {
      return `₹${amount.toFixed(2)}`;
    }
    return `$${amount.toFixed(2)}`;
  };

  // Calculate balances for each member
  const calculateBalances = () => {
    const balances = {};
    members.forEach((member) => {
      balances[member.name] = 0;
    });
    expenses.forEach((expense) => {
      const share = expense.amount / expense.participants.length;
      balances[expense.paidBy] += expense.amount;
      expense.participants.forEach((participant) => {
        if (participant !== expense.paidBy) {
          balances[participant] -= share;
        }
      });
    });
    return balances;
  };
  const balances = calculateBalances();

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  // Handle participant selection
  const toggleParticipant = (participant) => {
    setFormData((prev) => {
      const participants = prev.participants.includes(participant)
        ? prev.participants.filter((p) => p !== participant)
        : [...prev.participants, participant];
      return { ...prev, participants };
    });
  };

  // Handle custom split amounts
  const handleCustomSplitChange = (participant, amount) => {
    setFormData((prev) => ({
      ...prev,
      customSplits: {
        ...prev.customSplits,
        [participant]: parseFloat(amount) || 0,
      },
    }));
  };

  // Handle adding new member
  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    try {
      const response = await axios.post("https://superapploginbackend.onrender.com/api/members", {
        name: newMemberName.trim(),
      });
      setMembers([...members, response.data]);
      setFormData((prev) => ({
        ...prev,
        participants: [...prev.participants, response.data.name],
      }));
      setNewMemberName("");
      setShowAddMember(false);
    } catch (error) {
      console.error("Error adding member:", error);
    }
  };

  // Submit the expense form
  const handleSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(formData.amount);
    if (!amount || amount <= 0) return;

    // Find the selected category display name from the value
    const selectedCategory = categories.find(cat => cat.value === formData.category)?.name || formData.category;

    const expenseData = {
      title: formData.title,
      amount: amount,
      paidBy: formData.paidBy,
      currency: formData.currency,
      splitType: formData.splitType,
      date: new Date().toISOString().split("T")[0],
      icon: categories.find((cat) => cat.name === selectedCategory)?.icon || "💰",
      participants: formData.participants,
      customSplits: formData.splitType === "unequally" ? formData.customSplits : {},
      category: selectedCategory, // Save the display name to backend
    };

    try {
      if (editingExpense) {
        const response = await axios.put(
          `https://superapploginbackend.onrender.com/api/expenses/${editingExpense._id}`,
          expenseData
        );
        setExpenses(
          expenses.map((exp) =>
            exp._id === editingExpense._id ? response.data : exp
          )
        );
      } else {
        const response = await axios.post(
          "https://superapploginbackend.onrender.com/api/expenses",
          expenseData
        );
        setExpenses([...expenses, response.data]);
      }
      console.log("Saved expense:", expenseData); // Debug log
      setShowAddExpense(false);
      setEditingExpense(null);
      setFormData({
        title: "",
        amount: "",
        currency: "INR",
        paidBy: "You",
        splitType: "equally",
        participants: members.map((m) => m.name),
        customSplits: {},
        category: "food & dining", // Reset to lowercase value
      });
    } catch (error) {
      console.error("Error saving expense:", error);
    }
  };

  // Delete an expense
  const handleDeleteExpense = async (id) => {
    try {
      await axios.delete(`https://superapploginbackend.onrender.com/api/expenses/${id}`);
      setExpenses(expenses.filter((exp) => exp._id !== id));
      setEditingExpense(null);
      setShowAddExpense(false);
    } catch (error) {
      console.error("Error deleting expense:", error);
    }
  };

  // Start editing an expense
  const handleEditExpense = (expense) => {
    // Find the lowercase value for the category
    const categoryValue = categories.find(cat => cat.name.toLowerCase() === (expense.category || "Food & Dining").toLowerCase())?.value || "food & dining";
    setEditingExpense(expense);
    setFormData({
      title: expense.title,
      amount: expense.amount.toString(),
      currency: expense.currency || "USD",
      paidBy: expense.paidBy,
      splitType: expense.splitType,
      participants: expense.participants,
      customSplits: expense.customSplits || {},
      category: categoryValue,
    });
    setShowAddExpense(true);
  };

  // Show transaction details
  const handleShowDetails = (expense) => {
    setSelectedExpense(expense);
    setShowDetails(true);
  };

  // Share split details
  const handleShareDetails = (expense) => {
    const shareText = `
Expense: ${expense.title}
Amount: ${formatCurrency(expense.amount, expense.currency)}
Paid By: ${expense.paidBy}
Split Type: ${expense.splitType}
Date: ${new Date(expense.date).toISOString().split("T")[0]}
Category: ${expense.category || "N/A"}
Participants:
${expense.participants
  .map(
    (participant) =>
      `- ${participant} (${
        expense.splitType === "equally"
          ? formatCurrency(
              expense.amount / expense.participants.length,
              expense.currency
            )
          : formatCurrency(
              expense.customSplits[participant] || 0,
              expense.currency
            )
      })`
  )
  .join("\n")}
`.trim();

    if (navigator.share) {
      navigator
        .share({
          title: `Expense: ${expense.title}`,
          text: shareText,
        })
        .catch((error) => console.error("Error sharing:", error));
    } else {
      navigator.clipboard.writeText(shareText).then(() => {
        alert("Split details copied to clipboard!");
      });
    }
  };

  // Download receipt as PDF
  const handleDownloadReceipt = (expense) => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Expense Receipt", 105, 20, { align: "center" });
    doc.setFontSize(14);
    doc.text("Goa Trip 2025", 105, 30, { align: "center" });
    doc.setFontSize(12);
    doc.text(`Title: ${expense.title}`, 20, 50);
    doc.text(`Amount: ${formatCurrency(expense.amount, expense.currency)}`, 20, 60);
    doc.text(`Paid By: ${expense.paidBy}`, 20, 70);
    doc.text(`Split Type: ${expense.splitType}`, 20, 80);
    doc.text(`Date: ${new Date(expense.date).toISOString().split("T")[0]}`, 20, 90);
    doc.text(`Category: ${expense.category || "N/A"}`, 20, 100);
    doc.text("Participants:", 20, 110);
    let yPos = 120;
    expense.participants.forEach((participant) => {
      const amount =
        expense.splitType === "equally"
          ? formatCurrency(
              expense.amount / expense.participants.length,
              expense.currency
            )
          : formatCurrency(
              expense.customSplits[participant] || 0,
              expense.currency
            );
      doc.text(`- ${participant} (${amount})`, 30, yPos);
      yPos += 10;
    });
    doc.save(`${expense.title}_receipt.pdf`);
  };

  // Filter expenses based on search and filter options - normalized to lowercase
  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const matchesSearch =
        expense.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (expense.paidBy || '').toLowerCase().includes(searchQuery.toLowerCase());
      let matchesFilter = true;
      const expenseCategoryLower = (expense.category || "food & dining").toLowerCase().replace(/ & /g, ' & ');
      const filterLower = filterOption.toLowerCase();
      if (filterOption === "youpaid") {
        matchesFilter = expense.paidBy === "You";
      } else if (filterOption === "otherspaid") {
        matchesFilter = expense.paidBy !== "You";
      } else if (filterOption !== "all") {
        matchesFilter = expenseCategoryLower === filterLower;
      }
      console.log(
        `Filtering expense: ${expense.title}, Category (lower): ${expenseCategoryLower}, Filter (lower): ${filterLower}, Matches: ${matchesSearch && matchesFilter}`
      ); // Debug log with normalized values
      return matchesSearch && matchesFilter;
    });
  }, [expenses, searchQuery, filterOption]);

  // Tab navigation items
  const tabs = [
    { id: "expenses", label: "Expenses", icon: TrendingUp },
    { id: "balances", label: "Balances", icon: CreditCard },
    { id: "members", label: "Members", icon: Users },
    { id: "reports", label: "Reports", icon: TrendingUp },
  ];

  // Smart features data
  const features = [
    {
      id: 1,
      title: "Currency Converter",
      description: "Real-time exchange rates",
      icon: TrendingUp,
      color: "teal",
    },
    {
      id: 2,
      title: "Settle via UPI/PayPal",
      description: "Easy payments & transfers",
      icon: CreditCard,
      color: "blue",
    },
    {
      id: 3,
      title: "Expense Reminders",
      description: "Never miss a payment",
      icon: Bell,
      color: "yellow",
    },
    {
      id: 4,
      title: "Gamified Badges",
      description: "Celebrate financial milestones",
      icon: Award,
      color: "green",
    },
    {
      id: 5,
      title: "Trip Notes & Chat",
      description: "Collaborate with friends",
      icon: MessageSquare,
      color: "purple",
    },
  ];

  // Generate report data
  const generateCategoryReport = () => {
    const categoryTotals = {};
    categories.forEach((category) => {
      categoryTotals[category.name] = 0;
    });
    expenses.forEach((expense) => {
      const category = expense.category || "Food & Dining"; // Use display name
      if (categoryTotals[category] !== undefined) {
        categoryTotals[category] += expense.amount;
      }
    });
    const total = Object.values(categoryTotals).reduce(
      (sum, amount) => sum + amount,
      0
    );
    return categories.map((category) => ({
      ...category,
      amount: categoryTotals[category.name],
      percentage: total > 0 ? Math.round((categoryTotals[category.name] / total) * 100) : 0,
    }));
  };
  const categoryReport = generateCategoryReport();

  return (
    <>
          <Header />

      <div className="min-h-screen max-w-7xl mx-auto pt-30">
        {/* Hero Section */}
        <div className="relative">
          <div
            className="lg:w-[100%] 2xl:w-[100%] w-[90%] h-40 sm:h-32 md:h-60 lg:h-80 mx-auto bg-gradient-to-r from-cyan-400 via-teal-400 to-yellow-400 rounded-b-3xl md:rounded-2xl bg-cover bg-center overflow-hidden"
            style={{
              backgroundImage: `linear-gradient(45deg, rgba(6, 182, 212, 0.85), rgba(20, 184, 166, 0.85), rgba(251, 191, 36, 0.85)), url(https://images.unsplash.com/photo-1559827260-dc66d52bef19?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80)`,
            }}
          >
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center px-4">
                <h1
                  className="text-white text-3xl md:text-6xl font-extrabold mb-2 uppercase"
                  style={{
                    textShadow: `
                      2px 2px 0 #000,
                      4px 4px 0 rgba(0,0,0,0.7),
                      6px 6px 0 rgba(0,0,0,0.5)
                    `,
                  }}
                >
                  Goa Trip 2025
                </h1>
                <p className="text-white text-sm md:text-lg max-w-2xl">
                  Track expenses, split bills, and manage your trip budget with ease
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Section */}
        <div className="px-4 md:px-8 py-6 md:py-8 w-[100%] mx-auto -mt-6 md:-mt-20 relative z-10">
          <div className="bg-white rounded-2xl shadow-lg p-6">
            {isMobile ? (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-gray-600 text-sm">Total Spent</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(totalSpent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 text-sm">Your Expenses</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(yourExpenses)}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-gray-600 text-sm">Your Balance</p>
                  <p
                    className={`text-2xl font-bold ${
                      yourShare < 0 ? "text-red-500" : "text-green-500"
                    }`}
                  >
                    {formatBalance(yourShare)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="text-center">
                  <p className="text-gray-600 text-sm mb-2">Total Spent</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {formatCurrency(totalSpent)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-gray-600 text-sm mb-2">Your Expenses</p>
                  <p className="text-3xl font-bold text-gray-900">
                    {formatCurrency(yourExpenses)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-gray-600 text-sm mb-2">Your Balance</p>
                  <p
                    className={`text-3xl font-bold ${
                      yourShare < 0 ? "text-red-500" : "text-green-500"
                    }`}
                  >
                    {formatBalance(yourShare)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Tabs - Desktop Only */}
        {!isMobile && (
          <div className="px-4 md:px-8 overflow-scroll md:overflow-hidden mb-6 w-[100%] mx-auto">
            <div className="flex items-center justify-between">
              <div className="flex bg-gray-100 rounded-xl p-1 w-fit">
                {tabs.map((tab) => {
                  const IconComponent = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-6 py-3 flex items-center space-x-2 rounded-lg font-medium transition-all ${
                        activeTab === tab.id
                          ? "bg-white text-teal-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      <IconComponent size={18} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center space-x-3">
                {/* <div className="relative">
                  <button
                    onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                    className="flex items-center space-x-1 text-gray-600 hover:text-gray-900 bg-white py-2 px-4 rounded-lg border border-gray-200 shadow-sm"
                  >
                    <Filter size={16} />
                    <span>Fi</span>
                    <ChevronDown size={16} />
                  </button>
                  {showFilterDropdown && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10  ">
                      <div className="p-2">
                        <div className="text-xs text-gray-500 px-2 py-1 ">
                          FILTER
                        </div>
                        <button
                          className={`block w-full text-left px-4 py-2 text-sm rounded-md ${
                            filterOption === "all"
                              ? "bg-teal-50 text-teal-700"
                              : "hover:bg-gray-100"
                          }`}
                          onClick={() => {
                            console.log("Setting filter to: all");
                            setFilterOption("all");
                            setShowFilterDropdown(false);
                          }}
                        >
                          All Expenses
                        </button>
                        <button
                          className={`block w-full text-left px-4 py-2 text-sm rounded-md ${
                            filterOption === "youpaid"
                              ? "bg-teal-50 text-teal-700"
                              : "hover:bg-gray-100"
                          }`}
                          onClick={() => {
                            console.log("Setting filter to: youpaid");
                            setFilterOption("youpaid");
                            setShowFilterDropdown(false);
                          }}
                        >
                          You Paid
                        </button>
                        <button
                          className={`block w-full text-left px-4 py-2 text-sm rounded-md ${
                            filterOption === "otherspaid"
                              ? "bg-teal-50 text-teal-700"
                              : "hover:bg-gray-100"
                          }`}
                          onClick={() => {
                            console.log("Setting filter to: otherspaid");
                            setFilterOption("otherspaid");
                            setShowFilterDropdown(false);
                          }}
                        >
                          Others Paid
                        </button>
                        {categories.map((category) => (
                          <button
                            key={category.value}
                            className={`block w-full text-left px-4 py-2 text-sm rounded-md ${
                              filterOption === category.value
                                ? "bg-teal-50 text-teal-700"
                                : "hover:bg-gray-100 " 
                            }`}
                            onClick={() => {
                              console.log("Setting filter to:", category.value);
                              setFilterOption(category.value);
                              setShowFilterDropdown(false);
                            }}
                          >
                            {category.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div> */}
                <button
                  onClick={() => setShowAddExpense(true)}
                  className="bg-teal-500 hover:bg-teal-600 text-white p-3 rounded-xl shadow-lg transition-colors flex items-center space-x-2"
                >
                  <Plus size={20} />
                  <span>Add Expense</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content */}
        <div className="px-4 md:px-8 pb-6 w-[100%] mx-auto">
          {activeTab === "expenses" && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl md:text-2xl font-bold text-gray-900">
                  {isMobile ? "Recent Expenses" : "Expenses"}
                </h2>
                {!isMobile && (
                  <div className="flex items-center bg-gray-100 rounded-lg px-3 py-2 w-64">
                    <Search size={18} className="text-gray-400 mr-2" />
                    <input
                      type="text"
                      placeholder="Search expenses..."
                      className="bg-transparent w-full focus:outline-none text-sm"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                )}
              </div>

              {/* Mobile Search and Filter */}
              {isMobile && (
                <div className="flex space-x-2 mb-4">
                  <div className="flex items-center bg-gray-100 rounded-lg px-3 py-2 flex-1">
                    <Search size={18} className="text-gray-400 mr-2" />
                    <input
                      type="text"
                      placeholder="Search expenses..."
                      className="bg-transparent w-full focus:outline-none text-sm"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <select
                    className="bg-gray-100 rounded-lg px-3 py-2 text-sm"
                    value={filterOption}
                    onChange={(e) => {
                      console.log("Mobile filter set to:", e.target.value);
                      setFilterOption(e.target.value);
                    }}
                  >
                    <option value="all">All</option>
                    <option value="youpaid">You Paid</option>
                    <option value="otherspaid">Others Paid</option>
                    {categories.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Expense List */}
              <div className="space-y-3 grid lg:grid-cols-2 grid-cols-1 gap-4">
                {filteredExpenses.map((expense) => (
                  <div
                    key={expense._id}
                    className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 h-fit group relative"
                  >
                    {!isMobile && (
                      <div className="absolute top-12 left-[70%] flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleEditExpense(expense)}
                          className="p-1 bg-gray-100 rounded hover:bg-teal-100 text-gray-600 hover:text-teal-600"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteExpense(expense._id)}
                          className="p-1 bg-gray-100 rounded hover:bg-red-100 text-gray-600 hover:text-red-600"
                        >
                          <Trash2 size={14} />
                        </button>
                        <button
                          onClick={() => handleShowDetails(expense)}
                          className="p-1 bg-gray-100 rounded hover:bg-blue-100 text-gray-600 hover:text-blue-600"
                        >
                          <Eye size={14} />
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-between   ">
                      <div className="flex items-center space-x-3 flex-1">
                        <div className="p-2 bg-teal-50 rounded-lg text-teal-600 group-hover:bg-teal-100 transition-colors">
                          <div className="text-xl">{expense.icon}</div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-gray-900 text-sm md:text-base truncate">
                            {expense.title}
                          </h3>
                          <p className="text-gray-500 text-xs md:text-sm">
                            Paid by {expense.paidBy}
                            {!isMobile && expense.splitType && (
                              <>
                                <span className="mx-1">•</span>
                                <span>{expense.splitType}</span>
                              </>
                            )}
                            {!isMobile && expense.date && (
                              <>
                                <span className="mx-1">•</span>
                                <span>{new Date(expense.date).toISOString().split("T")[0]}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p
                          className={`font-bold text-lg ${
                            isMobile && expense.paidBy !== "You"
                              ? "text-red-500"
                              : "text-gray-900"
                          }`}
                        >
                          {isMobile
                            ? formatBalance(
                                expense.paidBy === "You"
                                  ? expense.amount -
                                      expense.amount / expense.participants.length
                                  : -(expense.amount / expense.participants.length),
                                expense.currency
                              )
                            : formatCurrency(expense.amount, expense.currency)}
                        </p>
                        {!isMobile && (
                          <div className="flex justify-end mt-1">
                            <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">
                              {expense.splitType}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    {isMobile && (
                      <div className="flex justify-end mt-3 space-x-2">
                        <button
                          onClick={() => handleEditExpense(expense)}
                          className="p-1 bg-gray-100 rounded text-teal-600"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteExpense(expense._id)}
                          className="p-1 bg-gray-100 rounded text-red-600"
                        >
                          <Trash2 size={14} />
                        </button>
                        <button
                          onClick={() => handleShowDetails(expense)}
                          className="p-1 bg-gray-100 rounded text-blue-600"
                        >
                          <Eye size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {filteredExpenses.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No expenses found.{" "}
                  {searchQuery
                    ? "Try a different search."
                    : "Add your first expense!"}
                </div>
              )}
            </div>
          )}

          {/* Transaction Details Modal */}
          {showDetails && selectedExpense && (
            <div className="fixed inset-0 bg-black/40 bg-opacity-30 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-white p-4 border-b border-gray-200 flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">
                    Transaction Details
                  </h2>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleShareDetails(selectedExpense)}
                      className="p-1 bg-gray-100 rounded hover:bg-blue-100 text-gray-600 hover:text-blue-600"
                    >
                      <Share2 size={20} />
                    </button>
                    <button
                      onClick={() => handleDownloadReceipt(selectedExpense)}
                      className="p-1 bg-gray-100 rounded hover:bg-green-100 text-gray-600 hover:text-green-600"
                    >
                      <Download size={20} />
                    </button>
                    <button
                      onClick={() => setShowDetails(false)}
                      className="p-1 rounded-full hover:bg-gray-100"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Title
                    </label>
                    <p className="text-gray-900">{selectedExpense.title}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Amount
                    </label>
                    <p className="text-gray-900">
                      {formatCurrency(selectedExpense.amount, selectedExpense.currency)}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Paid By
                    </label>
                    <p className="text-gray-900">{selectedExpense.paidBy}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Split Type
                    </label>
                    <p className="text-gray-900">{selectedExpense.splitType}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Date
                    </label>
                    <p className="text-gray-900">
                      {new Date(selectedExpense.date).toISOString().split("T")[0]}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Category
                    </label>
                    <p className="text-gray-900">{selectedExpense.category || "N/A"}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Participants
                    </label>
                    <ul className="list-disc pl-5 text-gray-900">
                      {selectedExpense.participants.map((participant) => (
                        <li key={participant}>
                          {participant} (
                          {selectedExpense.splitType === "equally"
                            ? formatCurrency(
                                selectedExpense.amount / selectedExpense.participants.length,
                                selectedExpense.currency
                              )
                            : formatCurrency(
                                selectedExpense.customSplits[participant] || 0,
                                selectedExpense.currency
                              )}
                          )
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "balances" && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Balances</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-red-50 rounded-xl p-5">
                  <h3 className="font-semibold text-gray-900 mb-4">You Owe</h3>
                  <div className="space-y-4">
                    {members
                      .filter(
                        (member) =>
                          member.name !== "You" && balances[member.name] < 0
                      )
                      .map((member) => (
                        <div
                          key={member._id}
                          className="flex items-center justify-between"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                              <span className="text-red-600 font-semibold">-</span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{member.name}</p>
                              <p className="text-sm text-gray-500">Trip member</p>
                            </div>
                          </div>
                          <p className="text-red-600 font-semibold">
                            {formatBalance(Math.abs(balances[member.name]))}
                          </p>
                        </div>
                      ))}
                    {members.filter(
                      (member) =>
                        member.name !== "You" && balances[member.name] < 0
                    ).length === 0 && (
                      <p className="text-gray-500 text-center py-4">
                        You don't owe anyone
                      </p>
                    )}
                  </div>
                </div>
                <div className="bg-green-50 rounded-xl p-5">
                  <h3 className="font-semibold text-gray-900 mb-4">You Are Owed</h3>
                  <div className="space-y-4  ">
                    {members
                      .filter(
                        (member) =>
                          member.name !== "You" && balances[member.name] > 0
                      )
                      .map((member) => (
                        <div
                          key={member._id}
                          className="flex items-center justify-between"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                              <span className="text-green-600 font-semibold">+</span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{member.name}</p>
                              <p className="text-sm text-gray-500">Trip member</p>
                            </div>
                          </div>
                          <p className="text-green-600 font-semibold">
                            {formatBalance(balances[member.name])}
                          </p>
                        </div>
                      ))}
                    {members.filter(
                      (member) =>
                        member.name !== "You" && balances[member.name] > 0
                    ).length === 0 && (
                      <p className="text-gray-500 text-center py-4">
                        No one owes you
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "members" && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">Trip Members</h2>
                <button
                  onClick={() => setShowAddMember(true)}
                  className="bg-teal-500 hover:bg-teal-600 text-white p-2 rounded-lg flex items-center space-x-2"
                >
                  <Plus size={16} />
                  <span>Add Member</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {members.map((member) => (
                  <div
                    key={member._id}
                    className="bg-gray-50 rounded-xl p-5 flex items-center space-x-4"
                  >
                    <div className="w-12 h-12 bg-teal-100 rounded-full flex items-center justify-center">
                      <span className="text-teal-600 font-semibold">
                        {member.name.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{member.name}</p>
                      <p className="text-sm text-gray-500">{member.role}</p>
                      <p
                        className={`text-sm font-medium ${
                          balances[member.name] < 0
                            ? "text-red-600"
                            : "text-green-600"
                        }`}
                      >
                        {formatBalance(balances[member.name])}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "reports" && (
            <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 md:p-10 mb-6 md:mb-10">
              <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6 md:mb-10">
                Expense Reports
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
                <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-2xl p-6 shadow-md">
                  <h3 className="font-semibold text-gray-900 mb-6 text-lg md:text-xl">
                    Spending by Category
                  </h3>
                  <div className="space-y-6">
                    {categoryReport.map((category, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-4">
                          <div className="w-10 h-10 bg-teal-200 rounded-xl flex items-center justify-center text-xl">
                            <span className="text-teal-600">{category.icon}</span>
                          </div>
                          <span className="font-semibold text-gray-900 text-md md:text-lg">
                            {category.name}
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-gray-900 text-md md:text-lg">
                            {formatCurrency(category.amount)}
                          </p>
                          <p className="text-xs text-gray-500">
                            {category.percentage}% of total
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-2xl p-6 shadow-md">
                  <h3 className="font-semibold text-gray-900 mb-6 text-lg md:text-xl">
                    Monthly Spending
                  </h3>
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900 text-md md:text-lg">
                        January
                      </span>
                      <div className="flex flex-col items-end w-40 md:w-48">
                        <p className="font-bold text-gray-900 text-md md:text-lg">
                          {formatCurrency(420.5)}
                        </p>
                        <div className="w-full h-3 bg-gray-200 rounded-full mt-2">
                          <div
                            className="h-3 bg-teal-500 rounded-full"
                            style={{ width: "58%" }}
                          ></div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900 text-md md:text-lg">
                        February
                      </span>
                      <div className="flex flex-col items-end w-40 md:w-48">
                        <p className="font-bold text-gray-900 text-md md:text-lg">
                          {formatCurrency(325.75)}
                        </p>
                        <div className="w-full h-3 bg-gray-200 rounded-full mt-2">
                          <div
                            className="h-3 bg-teal-500 rounded-full"
                            style={{ width: "45%" }}
                          ></div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900 text-md md:text-lg">
                        March
                      </span>
                      <div className="flex flex-col items-end w-40 md:w-48">
                        <p className="font-bold text-gray-900 text-md md:text-lg">
                          {formatCurrency(510.25)}
                        </p>
                        <div className="w-full h-3 bg-gray-200 rounded-full mt-2">
                          <div
                            className="h-3 bg-teal-500 rounded-full"
                            style={{ width: "70%" }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Add Expense Modal */}
        {showAddExpense && (
          <div className="fixed inset-0 bg-black/40 bg-opacity-30 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white p-4 border-b border-gray-200 flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingExpense ? "Edit Expense" : "Add Expense"}
                </h2>
                <button
                  onClick={() => {
                    setShowAddExpense(false);
                    setEditingExpense(null);
                  }}
                  className="p-1 rounded-full hover:bg-gray-100"
                >
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    placeholder="Dinner, Taxi, etc."
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    required
                  >
                    {categories.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Currency
                    </label>
                    <select
                      name="currency"
                      value={formData.currency}
                      onChange={handleInputChange}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Amount
                    </label>
                    <input
                      type="number"
                      name="amount"
                      value={formData.amount}
                      onChange={handleInputChange}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                      placeholder="0.00"
                      min="0.01"
                      step="0.01"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Paid By
                  </label>
                  <select
                    name="paidBy"
                    value={formData.paidBy}
                    onChange={handleInputChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  >
                    {members.map((member) => (
                      <option key={member._id} value={member.name}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Split Type
                  </label>
                  <select
                    name="splitType"
                    value={formData.splitType}
                    onChange={handleInputChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  >
                    <option value="equally">Split Equally</option>
                    <option value="unequally">Split Unequally</option>
                    <option value="byShares">By Shares</option>
                    <option value="byPercentage">By Percentage</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Participants
                  </label>
                  <div className="space-y-2">
                    {members.map((member) => (
                      <div key={member._id} className="flex items-center">
                        <input
                          type="checkbox"
                          id={`participant-${member._id}`}
                          checked={formData.participants.includes(member.name)}
                          onChange={() => toggleParticipant(member.name)}
                          className="h-4 w-4 text-teal-600 focus:ring-teal-500 border-gray-300 rounded"
                        />
                        <label
                          htmlFor={`participant-${member._id}`}
                          className="ml-2 text-gray-700"
                        >
                          {member.name}
                        </label>
                        {formData.splitType === "unequally" &&
                          formData.participants.includes(member.name) && (
                            <input
                              type="number"
                              placeholder="Amount"
                              value={formData.customSplits[member.name] || ""}
                              onChange={(e) =>
                                handleCustomSplitChange(member.name, e.target.value)
                              }
                              className="ml-2 p-1 border border-gray-300 rounded w-20"
                            />
                          )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowAddMember(true)}
                      className="text-teal-600 hover:text-teal-700 font-medium mt-2 flex items-center"
                    >
                      <Plus size={16} className="mr-1" />
                      Add New Member
                    </button>
                  </div>
                </div>
                <div className="pt-4">
                  <button
                    type="submit"
                    className="w-full bg-teal-500 hover:bg-teal-600 text-white py-3 px-4 rounded-lg font-medium transition-colors"
                  >
                    {editingExpense ? "Update Expense" : "Add Expense"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Member Modal */}
        {showAddMember && (
          <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50 p-4 backdrop-blur-xl">
            <div className="bg-white rounded-2xl w-full max-w-md p-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">Add New Member</h2>
                <button
                  onClick={() => setShowAddMember(false)}
                  className="p-1 rounded-full hover:bg-gray-100"
                >
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleAddMember} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Member Name
                  </label>
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    placeholder="Enter name"
                    required
                  />
                </div>
                <div className="pt-4">
                  <button
                    type="submit"
                    className="w-full bg-teal-500 hover:bg-teal-600 text-white py-3 px-4 rounded-lg font-medium transition-colors"
                  >
                    Add Member
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Smart Features Section - Desktop Only */}
        {!isMobile && activeTab === "expenses" && (
          <div className="px-4 md:px-8 pb-8 w-[100%] mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Smart Features</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature) => {
                const IconComponent = feature.icon;
                const colorMap = {
                  teal: { bg: "bg-teal-100", icon: "bg-teal-500" },
                  blue: { bg: "bg-blue-100", icon: "bg-blue-500" },
                  yellow: { bg: "bg-yellow-100", icon: "bg-yellow-500" },
                  green: { bg: "bg-green-100", icon: "bg-green-500" },
                  purple: { bg: "bg-purple-100", icon: "bg-purple-500" },
                };
                const colors = colorMap[feature.color] || colorMap.teal;
                return (
                  <div
                    key={feature.id}
                    className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-all duration-200 hover:-translate-y-1"
                  >
                    <div className="flex items-start space-x-4">
                      <div className={`p-3 rounded-xl ${colors.bg}`}>
                        <IconComponent
                          size={20}
                          className={`text-white ${colors.icon} rounded-lg p-0.5`}
                        />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-1">
                          {feature.title}
                        </h3>
                        <p className="text-gray-600 text-sm">{feature.description}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mobile Bottom Navigation */}
        {isMobile && (
          <>
            <div className="h-16"></div>
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 h-16 shadow-lg">
              <div className="flex justify-around items-center h-full px-1">
                {tabs.map((tab) => {
                  const IconComponent = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex flex-col items-center justify-center py-2 px-3 ${
                        activeTab === tab.id ? "text-teal-500" : "text-gray-400"
                      }`}
                    >
                      <IconComponent size={20} className="mb-1" />
                      <span className="text-xs">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {!showAddExpense && (
              <div className="fixed bottom-4 right-[44%] z-50">
                <button
                  onClick={() => setShowAddExpense(true)}
                  className="bg-teal-500 hover:bg-teal-600 text-white p-2 rounded-full shadow-lg transition-colors flex items-center"
                >
                  <Plus size={24} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
            <Footer />

    </>
  );
};

export default ExpenseTracker;