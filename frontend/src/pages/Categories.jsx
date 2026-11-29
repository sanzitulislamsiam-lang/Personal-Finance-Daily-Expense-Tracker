import React, { useState, useEffect } from 'react';
import {
  Tag,
  Plus,
  Trash2,
  Edit3,
  FolderPlus,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Palette,
  TrendingDown,
  TrendingUp,
  FolderTree,
  Layers,
} from 'lucide-react';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../api/categoryApi';

const PRESET_COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#10B981', '#06B6D4',
  '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#64748B'
];

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('Expense'); // 'Expense' or 'Income'
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ type: '', message: '' });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const initialForm = {
    name: '',
    type: 'Expense',
    color: '#10B981',
    parentCategory: '',
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    fetchCategoriesList();
  }, [activeTab]);

  const fetchCategoriesList = async () => {
    try {
      setLoading(true);
      const data = await getCategories({ type: activeTab });
      setCategories(Array.isArray(data) ? data : data.categories || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load categories.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (cat = null, defaultParent = '') => {
    if (cat) {
      setEditingCategory(cat);
      setFormData({
        name: cat.name,
        type: cat.type,
        color: cat.color || '#10B981',
        parentCategory: cat.parentCategory?._id || cat.parentCategory || '',
      });
    } else {
      setEditingCategory(null);
      setFormData({
        ...initialForm,
        type: activeTab,
        color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)],
        parentCategory: defaultParent,
      });
    }
    setIsModalOpen(true);
    setNotification({ type: '', message: '' });
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingCategory(null);
    setFormData(initialForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNotification({ type: '', message: '' });

    try {
      if (editingCategory) {
        await updateCategory(editingCategory._id, formData);
        setNotification({ type: 'success', message: 'Category updated successfully!' });
      } else {
        await createCategory(formData);
        setNotification({
          type: 'success',
          message: formData.parentCategory ? 'Subcategory created!' : 'New category created!',
        });
      }
      handleCloseModal();
      fetchCategoriesList();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save category.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      await deleteCategory(id);
      setNotification({ type: 'success', message: `"${name}" removed successfully.` });
      fetchCategoriesList();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Cannot delete default system categories.',
      });
    }
  };

  // Group root categories and their respective subcategories
  const rootCategories = categories.filter((c) => !c.parentCategory);
  const getSubcategories = (parentId) =>
    categories.filter((c) => (c.parentCategory?._id || c.parentCategory) === parentId);

  const customRootCount = rootCategories.filter((c) => !c.isDefault).length;
  const totalSubcategoryCount = categories.filter((c) => c.parentCategory).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl border border-white/5">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold">
              <FolderTree className="w-3.5 h-3.5" />
              Category & Subcategory Hierarchy
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">Spending & Income Categories</h1>
            <p className="text-xs text-slate-300">
              Organize transactions with custom parent categories and subcategories with color badges.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleOpenModal()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs tracking-wider uppercase shadow-lg shadow-emerald-500/25 transition-all hover:scale-105"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              New Category
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-white/10">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Categories</span>
            <div className="text-2xl font-black text-white mt-0.5">{rootCategories.length}</div>
            <span className="text-[10px] text-emerald-400">{customRootCount} custom added</span>
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Subcategories</span>
            <div className="text-2xl font-black text-white mt-0.5">{totalSubcategoryCount}</div>
            <span className="text-[10px] text-slate-400">Nested labels</span>
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Viewing</span>
            <div className="text-xl font-black text-white mt-0.5">{activeTab}</div>
            <span className="text-[10px] text-slate-400">Switch below</span>
          </div>
        </div>

        {/* Tab Selection: Expense vs Income */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-white/10">
          <button
            onClick={() => setActiveTab('Expense')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'Expense'
                ? 'bg-red-500/20 text-red-300 border border-red-500/30 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            Expense Categories
          </button>
          <button
            onClick={() => setActiveTab('Income')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'Income'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Income Categories
          </button>
        </div>
      </div>

      {notification.message && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-xs font-semibold border shadow-sm ${
            notification.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-500" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="text-center py-16 text-slate-400 animate-pulse text-sm">
          Loading categories...
        </div>
      )}

      {/* Empty State */}
      {!loading && rootCategories.length === 0 && (
        <div className="text-center py-16 space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
            <Layers className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            No {activeTab} Categories Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            System defaults may still be loading or there are none yet. Click below to create your first custom {activeTab.toLowerCase()} category.
          </p>
          <button
            onClick={() => handleOpenModal()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            Create First Category
          </button>
        </div>
      )}

      {/* Categories & Subcategories List */}
      {!loading && rootCategories.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rootCategories.map((root) => {
            const subs = getSubcategories(root._id);

            return (
              <div
                key={root._id}
                className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Header: Root Category Name & Actions */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-5 h-5 rounded-full flex-shrink-0 shadow-sm border-2 border-white/30"
                        style={{ backgroundColor: root.color || '#10B981' }}
                      />
                      <div>
                        <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {root.name}
                        </h3>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {root.isDefault ? 'Standard Default' : 'Custom Category'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {!root.isDefault && (
                        <>
                          <button
                            onClick={() => handleOpenModal(root)}
                            className="p-1.5 text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
                            title="Edit Category"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(root._id, root.name)}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                            title="Delete Category & all subcategories"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Subcategories Section */}
                  <div className="py-3 space-y-2">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      Subcategories ({subs.length})
                    </div>
                    {subs.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic">No subcategories added yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {subs.map((sub) => (
                          <span
                            key={sub._id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60 group"
                          >
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: sub.color || root.color }}
                            />
                            {sub.name}
                            {/* Edit subcategory */}
                            <button
                              onClick={() => handleOpenModal(sub)}
                              className="text-slate-300 hover:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Edit Subcategory"
                            >
                              <Edit3 className="w-2.5 h-2.5" />
                            </button>
                            {/* Delete subcategory */}
                            <button
                              onClick={() => handleDelete(sub._id, sub.name)}
                              className="text-slate-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Delete Subcategory"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Add Subcategory Action */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                  <button
                    onClick={() => handleOpenModal(null, root._id)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <Plus className="w-3 h-3" />
                    Add Subcategory
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal for Creating / Editing Category or Subcategory */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingCategory
                    ? editingCategory.parentCategory
                      ? 'Edit Subcategory'
                      : 'Edit Category'
                    : formData.parentCategory
                    ? 'Add Subcategory'
                    : 'Add New Category'}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {formData.parentCategory
                    ? `Under: ${rootCategories.find((r) => r._id === formData.parentCategory)?.name || 'Parent Category'}`
                    : 'Top-level parent category'}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-sm font-bold w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  {formData.parentCategory ? 'Subcategory Name' : 'Category Name'} *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={formData.parentCategory ? 'e.g. Dining Out, Organic Produce' : 'e.g. Fitness & Gym'}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>

              {/* Type — only shown for new top-level categories */}
              {!formData.parentCategory && !editingCategory && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Category Type *
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                  >
                    <option value="Expense">Expense Category</option>
                    <option value="Income">Income Category</option>
                  </select>
                </div>
              )}

              {/* Parent Category Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Parent Category
                </label>
                <select
                  value={formData.parentCategory}
                  onChange={(e) => setFormData({ ...formData, parentCategory: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                >
                  <option value="">— None (Top-level Category) —</option>
                  {rootCategories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.type})
                    </option>
                  ))}
                </select>
              </div>

              {/* Color Tag Picker */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Color Badge
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {PRESET_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setFormData({ ...formData, color: col })}
                      className={`w-7 h-7 rounded-full transition-transform hover:scale-110 flex items-center justify-center ${
                        formData.color === col ? 'ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900 scale-110' : ''
                      }`}
                      style={{ backgroundColor: col }}
                    >
                      {formData.color === col && <span className="text-white text-xs font-bold">✓</span>}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full" style={{ backgroundColor: formData.color }} />
                  <span className="text-[11px] text-slate-500 font-mono">{formData.color}</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-xs shadow-md shadow-emerald-500/20 transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Saving...' : editingCategory ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
