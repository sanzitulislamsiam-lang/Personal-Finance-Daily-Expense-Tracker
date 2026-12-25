const PDFDocument = require('pdfkit');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Budget = require('../models/Budget');
const Goal = require('../models/Goal');

function escapeCsv(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsv).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsv).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

function buildTransactionFilter(userId, query) {
  const filter = { user: userId };
  if (query.type && ['Expense', 'Income'].includes(query.type)) {
    filter.type = query.type;
  }
  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) filter.date.$gte = new Date(query.startDate);
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }
  return filter;
}

function streamPdf(res, filename, renderFn) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  renderFn(doc);
  doc.end();
}

function renderPdfHeader(doc, title, subtitle) {
  doc
    .fontSize(18)
    .font('Helvetica-Bold')
    .fillColor('#0F172A')
    .text('FinancePulse', { continued: true })
    .fillColor('#10B981')
    .text('  |  ' + title);
  doc
    .moveDown(0.25)
    .fontSize(9)
    .font('Helvetica')
    .fillColor('#64748B')
    .text(subtitle);
  doc
    .moveTo(40, doc.y + 8)
    .lineTo(555, doc.y + 8)
    .strokeColor('#CBD5E1')
    .stroke();
  doc.moveDown(1);
}

// @desc    Get live export preview counts & sample rows
// @route   GET /api/export/preview
// @access  Private
exports.getExportPreview = async (req, res) => {
  try {
    const dataset = req.query.dataset || 'transactions';

    if (dataset === 'budgets') {
      const budgets = await Budget.find({ user: req.user._id })
        .populate('category', 'name')
        .sort({ year: -1, month: -1 });
      const totalLimit = budgets.reduce((sum, b) => sum + (b.monthlyLimit || 0), 0);
      return res.json({
        dataset: 'budgets',
        count: budgets.length,
        totals: { totalLimit },
        sample: budgets.slice(0, 5).map((b) => ({
          id: b._id,
          label: b.category?.name || 'Uncategorized',
          period: `${b.month}/${b.year}`,
          amount: b.monthlyLimit,
        })),
      });
    }

    if (dataset === 'goals') {
      const goals = await Goal.find({ user: req.user._id }).sort({ createdAt: -1 });
      const totalTarget = goals.reduce((sum, g) => sum + (g.targetAmount || 0), 0);
      const totalSaved = goals.reduce((sum, g) => sum + (g.currentAmount || 0), 0);
      return res.json({
        dataset: 'goals',
        count: goals.length,
        totals: { totalTarget, totalSaved },
        sample: goals.slice(0, 5).map((g) => ({
          id: g._id,
          label: g.name,
          period: g.status,
          amount: g.currentAmount,
          target: g.targetAmount,
        })),
      });
    }

    if (dataset === 'summary') {
      const [accounts, transactions, budgets, goals] = await Promise.all([
        Account.find({ user: req.user._id }),
        Transaction.find(buildTransactionFilter(req.user._id, req.query)),
        Budget.find({ user: req.user._id }),
        Goal.find({ user: req.user._id }),
      ]);
      const netWorth = accounts.reduce((sum, a) => sum + (a.balance || 0), 0);
      return res.json({
        dataset: 'summary',
        count: accounts.length + transactions.length + budgets.length + goals.length,
        totals: {
          accounts: accounts.length,
          transactions: transactions.length,
          budgets: budgets.length,
          goals: goals.length,
          netWorth,
        },
        sample: accounts.slice(0, 5).map((a) => ({
          id: a._id,
          label: a.name,
          period: a.accountType,
          amount: a.balance,
        })),
      });
    }

    const filter = buildTransactionFilter(req.user._id, req.query);
    const transactions = await Transaction.find(filter)
      .populate('category', 'name')
      .populate('account', 'name')
      .sort({ date: -1 });

    const totalIncome = transactions
      .filter((t) => t.type === 'Income')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = transactions
      .filter((t) => t.type === 'Expense')
      .reduce((sum, t) => sum + t.amount, 0);

    res.json({
      dataset: 'transactions',
      count: transactions.length,
      totals: {
        totalIncome,
        totalExpense,
        net: totalIncome - totalExpense,
      },
      sample: transactions.slice(0, 5).map((t) => ({
        id: t._id,
        label: t.category?.name || 'Uncategorized',
        period: new Date(t.date).toLocaleDateString(),
        type: t.type,
        amount: t.amount,
        account: t.account?.name || '',
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to load export preview' });
  }
};

// @desc    Export transactions in CSV, JSON, or PDF
// @route   GET /api/export/transactions
// @access  Private
exports.exportTransactions = async (req, res) => {
  try {
    const format = (req.query.format || 'csv').toLowerCase();
    const filter = buildTransactionFilter(req.user._id, req.query);
    const transactions = await Transaction.find(filter)
      .populate('category', 'name')
      .populate('account', 'name accountType')
      .sort({ date: -1 });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="transactions-export.json"');
      return res.send(JSON.stringify({ exportedAt: new Date().toISOString(), count: transactions.length, transactions }, null, 2));
    }

    if (format === 'pdf') {
      const totalIncome = transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
      const totalExpense = transactions.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0);
      const currency = req.user.preferredCurrency || 'BDT';

      return streamPdf(res, 'transactions-export.pdf', (doc) => {
        renderPdfHeader(
          doc,
          'Transactions Export',
          `Account Holder: ${req.user.name}  •  Records: ${transactions.length}  •  Generated: ${new Date().toLocaleString()}`
        );

        doc
          .fontSize(10)
          .font('Helvetica-Bold')
          .fillColor('#0F172A')
          .text(`Total Income: ${currency} ${totalIncome.toFixed(2)}   |   Total Expense: ${currency} ${totalExpense.toFixed(2)}   |   Net: ${currency} ${(totalIncome - totalExpense).toFixed(2)}`);
        doc.moveDown(1);

        if (transactions.length === 0) {
          doc.font('Helvetica').fillColor('#64748B').text('No matching transactions found.');
          return;
        }

        transactions.forEach((t, idx) => {
          if (doc.y > 740) doc.addPage();
          const dateStr = new Date(t.date).toLocaleDateString();
          const catName = t.category?.name || 'Uncategorized';
          const accName = t.account?.name || 'N/A';
          const sign = t.type === 'Income' ? '+' : '-';

          doc
            .fontSize(9)
            .font('Helvetica-Bold')
            .fillColor(t.type === 'Income' ? '#059669' : '#DC2626')
            .text(`${idx + 1}. [${t.type}] ${sign}${currency} ${t.amount.toFixed(2)}`, { continued: true })
            .font('Helvetica')
            .fillColor('#334155')
            .text(`   •   ${catName}   •   ${accName}   •   ${dateStr}${t.note ? `   •   ${t.note}` : ''}`);
          doc.moveDown(0.35);
        });
      });
    }

    const headers = ['Date', 'Type', 'Category', 'Account', 'Amount', 'Payment Method', 'Note', 'Tags'];
    const rows = transactions.map((t) => [
      new Date(t.date).toISOString().split('T')[0],
      t.type,
      t.category?.name || 'Uncategorized',
      t.account?.name || '',
      t.amount,
      t.account?.accountType || '',
      t.note || '',
      Array.isArray(t.tags) ? t.tags.join('; ') : '',
    ]);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions-export.csv"');
    return res.send(buildCsv(headers, rows));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to export transactions' });
  }
};

// @desc    Export budgets in CSV, JSON, or PDF
// @route   GET /api/export/budgets
// @access  Private
exports.exportBudgets = async (req, res) => {
  try {
    const format = (req.query.format || 'csv').toLowerCase();
    const budgets = await Budget.find({ user: req.user._id })
      .populate('category', 'name')
      .sort({ year: -1, month: -1 });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="budgets-export.json"');
      return res.send(JSON.stringify({ exportedAt: new Date().toISOString(), count: budgets.length, budgets }, null, 2));
    }

    if (format === 'pdf') {
      const currency = req.user.preferredCurrency || 'BDT';
      return streamPdf(res, 'budgets-export.pdf', (doc) => {
        renderPdfHeader(
          doc,
          'Monthly Budgets Export',
          `Account Holder: ${req.user.name}  •  Budgets: ${budgets.length}  •  Generated: ${new Date().toLocaleString()}`
        );

        if (budgets.length === 0) {
          doc.fontSize(10).font('Helvetica').fillColor('#64748B').text('No budgets configured.');
          return;
        }

        budgets.forEach((b, idx) => {
          if (doc.y > 740) doc.addPage();
          doc
            .fontSize(10)
            .font('Helvetica-Bold')
            .fillColor('#0F172A')
            .text(`${idx + 1}. ${b.category?.name || 'Uncategorized'} (${b.month}/${b.year})`, { continued: true })
            .font('Helvetica')
            .fillColor('#4F46E5')
            .text(`  —  Limit: ${currency} ${b.monthlyLimit.toFixed(2)}`);
          if (b.notes) {
            doc.fontSize(8.5).fillColor('#64748B').text(`    Notes: ${b.notes}`);
          }
          doc.moveDown(0.4);
        });
      });
    }

    const headers = ['Month', 'Year', 'Category', 'Monthly Limit', 'Notes'];
    const rows = budgets.map((b) => [
      b.month,
      b.year,
      b.category?.name || 'Uncategorized',
      b.monthlyLimit,
      b.notes || '',
    ]);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="budgets-export.csv"');
    return res.send(buildCsv(headers, rows));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to export budgets' });
  }
};

// @desc    Export savings goals in CSV, JSON, or PDF
// @route   GET /api/export/goals
// @access  Private
exports.exportGoals = async (req, res) => {
  try {
    const format = (req.query.format || 'csv').toLowerCase();
    const goals = await Goal.find({ user: req.user._id }).sort({ createdAt: -1 });

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="goals-export.json"');
      return res.send(JSON.stringify({ exportedAt: new Date().toISOString(), count: goals.length, goals }, null, 2));
    }

    if (format === 'pdf') {
      const currency = req.user.preferredCurrency || 'BDT';
      return streamPdf(res, 'goals-export.pdf', (doc) => {
        renderPdfHeader(
          doc,
          'Savings Goals Export',
          `Account Holder: ${req.user.name}  •  Goals: ${goals.length}  •  Generated: ${new Date().toLocaleString()}`
        );

        if (goals.length === 0) {
          doc.fontSize(10).font('Helvetica').fillColor('#64748B').text('No savings goals found.');
          return;
        }

        goals.forEach((g, idx) => {
          if (doc.y > 740) doc.addPage();
          const pct = g.targetAmount > 0 ? Math.min(100, ((g.currentAmount / g.targetAmount) * 100).toFixed(1)) : 0;
          doc
            .fontSize(10)
            .font('Helvetica-Bold')
            .fillColor('#0F172A')
            .text(`${idx + 1}. ${g.name} [${g.category}]`, { continued: true })
            .font('Helvetica')
            .fillColor('#059669')
            .text(`  —  ${currency} ${g.currentAmount.toFixed(2)} / ${currency} ${g.targetAmount.toFixed(2)} (${pct}%) [${g.status}]`);
          doc.moveDown(0.4);
        });
      });
    }

    const headers = ['Goal Name', 'Category', 'Saved Amount', 'Target Amount', 'Progress (%)', 'Status', 'Target Date', 'Notes'];
    const rows = goals.map((g) => {
      const pct = g.targetAmount > 0 ? Math.min(100, ((g.currentAmount / g.targetAmount) * 100).toFixed(1)) : 0;
      return [
        g.name,
        g.category,
        g.currentAmount,
        g.targetAmount,
        pct,
        g.status,
        g.targetDate ? new Date(g.targetDate).toISOString().split('T')[0] : '',
        g.notes || '',
      ];
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="goals-export.csv"');
    return res.send(buildCsv(headers, rows));
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to export savings goals' });
  }
};

// @desc    Export full financial summary in CSV, JSON, or PDF
// @route   GET /api/export/summary
// @access  Private
exports.exportSummary = async (req, res) => {
  try {
    const format = (req.query.format || 'pdf').toLowerCase();
    const [accounts, transactions, budgets, goals] = await Promise.all([
      Account.find({ user: req.user._id }),
      Transaction.find(buildTransactionFilter(req.user._id, req.query)).populate('category', 'name'),
      Budget.find({ user: req.user._id }).populate('category', 'name'),
      Goal.find({ user: req.user._id }),
    ]);

    const netWorth = accounts.reduce((sum, a) => sum + (a.balance || 0), 0);
    const totalIncome = transactions.filter((t) => t.type === 'Income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions.filter((t) => t.type === 'Expense').reduce((s, t) => s + t.amount, 0);

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="financial-summary.json"');
      return res.send(
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            overview: { netWorth, totalIncome, totalExpense, netCashFlow: totalIncome - totalExpense },
            accounts,
            budgets,
            goals,
            transactions,
          },
          null,
          2
        )
      );
    }

    if (format === 'csv') {
      const headers = ['Section', 'Name / Category', 'Type / Status', 'Amount / Balance', 'Extra'];
      const rows = [
        ...accounts.map((a) => ['Account', a.name, a.accountType, a.balance, a.currency]),
        ...budgets.map((b) => ['Budget', b.category?.name || 'Uncategorized', `${b.month}/${b.year}`, b.monthlyLimit, 'Monthly Limit']),
        ...goals.map((g) => ['Savings Goal', g.name, g.status, g.currentAmount, `Target: ${g.targetAmount}`]),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="financial-summary.csv"');
      return res.send(buildCsv(headers, rows));
    }

    const currency = req.user.preferredCurrency || 'BDT';
    return streamPdf(res, 'financial-summary.pdf', (doc) => {
      renderPdfHeader(
        doc,
        'Full Financial Summary',
        `Account Holder: ${req.user.name}  •  Currency: ${currency}  •  Generated: ${new Date().toLocaleString()}`
      );

      doc.fontSize(12).font('Helvetica-Bold').fillColor('#0F172A').text('Overview');
      doc.moveDown(0.3);
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#334155')
        .text(`Net Worth: ${currency} ${netWorth.toFixed(2)}`)
        .text(`Total Income: ${currency} ${totalIncome.toFixed(2)}`)
        .text(`Total Expense: ${currency} ${totalExpense.toFixed(2)}`)
        .text(`Net Cash Flow: ${currency} ${(totalIncome - totalExpense).toFixed(2)}`);
      doc.moveDown(0.8);

      doc.fontSize(12).font('Helvetica-Bold').fillColor('#0F172A').text(`Accounts (${accounts.length})`);
      doc.moveDown(0.25);
      accounts.forEach((a) => {
        doc.fontSize(9.5).font('Helvetica').fillColor('#334155').text(`• ${a.name} (${a.accountType}): ${currency} ${a.balance.toFixed(2)}`);
      });
      doc.moveDown(0.8);

      doc.fontSize(12).font('Helvetica-Bold').fillColor('#0F172A').text(`Savings Goals (${goals.length})`);
      doc.moveDown(0.25);
      goals.forEach((g) => {
        doc.fontSize(9.5).font('Helvetica').fillColor('#334155').text(`• ${g.name} [${g.status}]: ${currency} ${g.currentAmount.toFixed(2)} / ${currency} ${g.targetAmount.toFixed(2)}`);
      });
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to export financial summary' });
  }
};
