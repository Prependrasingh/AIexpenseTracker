import Category from "../models/Category.js";

const formatCategory = (category) => ({
  id: category._id,
  name: category.name,
  type: category.type,
  icon: category.icon,
  color: category.color,
  is_default: category.isDefault,
  currency: category.currency,
  created_at: category.createdAt,
});

export const getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ user: req.userId }).sort({ type: 1, name: 1 });
    res.json(categories.map(formatCategory));
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const createCategory = async (req, res) => {
  const { name, type, icon, color } = req.body;

  if (!name || !type) return res.status(400).json({ message: "Name and type are required" });
  if (!["income", "expense"].includes(type)) return res.status(400).json({ message: "Type must be either 'income' or 'expense'" });

  try {
    const category = await Category.create({ user: req.userId, name, type, icon, color, isDefault: false });
    res.status(201).json(formatCategory(category));
  } catch (error) {
    console.error("Error creating category:", error);
    if (error.code === 11000) return res.status(400).json({ message: "Category already exists" });
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateCategory = async (req, res) => {
  const { id } = req.params;
  const { name, icon, color } = req.body;

  try {
    const category = await Category.findOneAndUpdate(
      { _id: id, user: req.userId },
      { $set: { ...(name !== undefined && { name }), ...(icon !== undefined && { icon }), ...(color !== undefined && { color }) } },
      { new: true, runValidators: true },
    );

    if (!category) return res.status(404).json({ message: "Category not found" });
    res.json(formatCategory(category));
  } catch (error) {
    console.error("Error updating category:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const deleteCategory = async (req, res) => {
  const { id } = req.params;

  try {
    const category = await Category.findOneAndDelete({ _id: id, user: req.userId });
    if (!category) return res.status(404).json({ message: "Category not found" });
    res.status(200).json({ message: "Category deleted successfully" });
  } catch (error) {
    console.error("Error deleting category:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
