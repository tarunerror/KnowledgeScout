import React, { useState, useEffect } from 'react';
import { Settings, RefreshCw, Database, Activity, AlertCircle } from 'lucide-react';
import apiService from '../services/api';

const AdminPage = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [health, setHealth] = useState(null);
  const [meta, setMeta] = useState(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    await Promise.all([
      fetchStats(),
      fetchHealth(),
      fetchMeta()
    ]);
    setLoading(false);
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getIndexStats();
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchHealth = async () => {
    try {
      const response = await apiService.health();
      setHealth(response.data);
    } catch (error) {
      console.error('Error fetching health:', error);
    }
  };

  const fetchMeta = async () => {
    try {
      const response = await apiService.meta();
      setMeta(response.data);
    } catch (error) {
      console.error('Error fetching meta:', error);
    }
  };

  const handleRebuildIndexClick = () => {
    setShowConfirmDialog(true);
  };

  const handleConfirmRebuild = async () => {
    setShowConfirmDialog(false);
    setRebuilding(true);
    try {
      await apiService.rebuildIndex();
      await fetchStats(); // Refresh stats after rebuild
      alert('Index rebuilt successfully!');
    } catch (error) {
      console.error('Error rebuilding index:', error);
      alert('Failed to rebuild index');
    } finally {
      setRebuilding(false);
    }
  };

  const handleCancelRebuild = () => {
    setShowConfirmDialog(false);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <div className="mb-8">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-3">
          Administration
        </h1>
        <p className="text-gray-600 text-lg">Manage system settings and view statistics</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* System Health */}
        <div className="card border-l-4 border-success-500">
          <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-success-500 to-success-600 flex items-center justify-center mr-3 shadow-lg shadow-success-500/30">
              <Activity className="text-white" size={20} />
            </div>
            System Health
          </h2>

          {health ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-green-50 to-green-100/50 rounded-xl border-2 border-green-200">
                <span className="text-sm font-bold text-green-800">Status</span>
                <span className="text-sm bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-1.5 rounded-lg font-bold shadow-sm capitalize">
                  {health.status}
                </span>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
                <span className="text-sm font-bold text-gray-700">Timestamp</span>
                <span className="text-sm text-gray-600 font-medium">
                  {new Date(health.timestamp).toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center p-4 bg-gradient-to-r from-red-50 to-red-100/50 rounded-xl border-l-4 border-red-500">
              <AlertCircle className="text-red-500 mr-3" size={20} />
              <span className="text-sm text-red-800 font-medium">Unable to fetch health status</span>
            </div>
          )}
        </div>

        {/* System Information */}
        <div className="card border-l-4 border-primary-500">
          <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center mr-3 shadow-lg shadow-primary-500/30">
              <Settings className="text-white" size={20} />
            </div>
            System Information
          </h2>

          {meta ? (
            <div className="space-y-3">
              <div className="p-4 bg-gradient-to-r from-blue-50 to-blue-100/50 rounded-xl border-2 border-blue-200">
                <div className="text-sm font-bold text-blue-800 mb-2">Name</div>
                <div className="text-sm text-gray-900 font-medium">{meta.name}</div>
              </div>
              <div className="p-4 bg-gradient-to-r from-purple-50 to-purple-100/50 rounded-xl border-2 border-purple-200">
                <div className="text-sm font-bold text-purple-800 mb-2">Version</div>
                <div className="text-sm text-gray-900 font-medium">{meta.version}</div>
              </div>
              <div className="p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
                <div className="text-sm font-bold text-gray-700 mb-3">Available Endpoints</div>
                <div className="flex flex-wrap gap-2">
                  {meta.endpoints.map((endpoint, index) => (
                    <span key={index} className="text-xs bg-gradient-to-r from-primary-500 to-primary-600 text-white px-3 py-1.5 rounded-lg font-semibold shadow-sm">
                      {endpoint}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center p-4 bg-gradient-to-r from-red-50 to-red-100/50 rounded-xl border-l-4 border-red-500">
              <AlertCircle className="text-red-500 mr-3" size={20} />
              <span className="text-sm text-red-800 font-medium">Unable to fetch system information</span>
            </div>
          )}
        </div>

        {/* Index Statistics */}
        <div className="card border-l-4 border-secondary-500">
          <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-secondary-500 to-secondary-600 flex items-center justify-center mr-3 shadow-lg shadow-secondary-500/30">
              <Database className="text-white" size={20} />
            </div>
            Index Statistics
          </h2>

          {stats ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-blue-100/50 rounded-xl border-2 border-blue-200">
                <span className="text-sm font-bold text-blue-800">Total Documents</span>
                <span className="text-2xl text-blue-600 font-extrabold">{stats.total_documents}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-purple-50 to-purple-100/50 rounded-xl border-2 border-purple-200">
                <span className="text-sm font-bold text-purple-800">Total Embeddings</span>
                <span className="text-2xl text-purple-600 font-extrabold">{stats.total_embeddings}</span>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
                <span className="text-sm font-bold text-gray-700">Last Updated</span>
                <span className="text-sm text-gray-600 font-medium">
                  {new Date(stats.last_updated).toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center p-4 bg-gradient-to-r from-red-50 to-red-100/50 rounded-xl border-l-4 border-red-500">
              <AlertCircle className="text-red-500 mr-3" size={20} />
              <span className="text-sm text-red-800 font-medium">Unable to fetch index statistics</span>
            </div>
          )}
        </div>

        {/* Index Management */}
        <div className="card border-l-4 border-accent-500">
          <h2 className="text-xl font-bold mb-6 flex items-center text-gray-800">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-500 to-accent-600 flex items-center justify-center mr-3 shadow-lg shadow-accent-500/30">
              <RefreshCw className="text-white" size={20} />
            </div>
            Index Management
          </h2>

          <div className="space-y-4">
            <div className="p-5 bg-gradient-to-r from-yellow-50 to-yellow-100/50 border-l-4 border-yellow-500 rounded-xl">
              <h3 className="font-bold text-yellow-800 mb-2">Rebuild Search Index</h3>
              <p className="text-sm text-yellow-700 mb-4">
                Rebuild the vector search index for all documents. This process may take several minutes.
              </p>
              <button
                onClick={handleRebuildIndexClick}
                disabled={rebuilding}
                className="btn-primary w-full flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {rebuilding ? (
                  <>
                    <RefreshCw className="animate-spin mr-2" size={18} />
                    Rebuilding...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2" size={18} />
                    Rebuild Index
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* System Notes */}
      <div className="mt-8 card border-l-4 border-gray-400">
        <h2 className="text-xl font-bold mb-5 text-gray-800">System Notes</h2>
        <div className="space-y-4 text-sm text-gray-600">
          <div className="flex items-start space-x-3 p-3 bg-blue-50 rounded-xl border-l-4 border-blue-500">
            <span className="w-6 h-6 bg-blue-500 text-white rounded-lg flex items-center justify-center mt-0.5 flex-shrink-0 font-bold text-xs">
              1
            </span>
            <p className="font-medium text-blue-900">Query results are cached for 60 seconds to improve performance</p>
          </div>
          <div className="flex items-start space-x-3 p-3 bg-green-50 rounded-xl border-l-4 border-green-500">
            <span className="w-6 h-6 bg-green-500 text-white rounded-lg flex items-center justify-center mt-0.5 flex-shrink-0 font-bold text-xs">
              2
            </span>
            <p className="font-medium text-green-900">Private documents are only visible to their owners or via share tokens</p>
          </div>
          <div className="flex items-start space-x-3 p-3 bg-purple-50 rounded-xl border-l-4 border-purple-500">
            <span className="w-6 h-6 bg-purple-500 text-white rounded-lg flex items-center justify-center mt-0.5 flex-shrink-0 font-bold text-xs">
              3
            </span>
            <p className="font-medium text-purple-900">Vector similarity search uses pgvector for fast document retrieval</p>
          </div>
          <div className="flex items-start space-x-3 p-3 bg-orange-50 rounded-xl border-l-4 border-orange-500">
            <span className="w-6 h-6 bg-orange-500 text-white rounded-lg flex items-center justify-center mt-0.5 flex-shrink-0 font-bold text-xs">
              4
            </span>
            <p className="font-medium text-orange-900">Maximum file size for uploads is 10MB</p>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-8 max-w-md mx-4 shadow-2xl animate-scale-in border border-gray-200">
            <div className="w-16 h-16 bg-yellow-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <RefreshCw className="text-yellow-600" size={32} />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3 text-center">
              Confirm Index Rebuild
            </h3>
            <p className="text-gray-600 mb-8 text-center">
              Are you sure you want to rebuild the search index? This process may take several minutes and will temporarily affect search performance.
            </p>
            <div className="flex space-x-4">
              <button
                onClick={handleCancelRebuild}
                className="btn-secondary flex-1"
                disabled={rebuilding}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRebuild}
                className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                disabled={rebuilding}
              >
                {rebuilding ? 'Rebuilding...' : 'Rebuild Index'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;