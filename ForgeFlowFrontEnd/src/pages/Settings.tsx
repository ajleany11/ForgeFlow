import React, { useState } from 'react';

interface SettingsCategory {
  id: string;
  name: string;
  icon: string;
  description: string;
}

const Settings: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('account');

  const categories: SettingsCategory[] = [
    {
      id: 'account',
      name: 'Account',
      icon: '👤',
      description: 'Manage your account settings and profile',
    },
    {
      id: 'security',
      name: 'Security',
      icon: '🔒',
      description: 'Password, two-factor authentication, and more',
    },
    {
      id: 'notifications',
      name: 'Notifications',
      icon: '🔔',
      description: 'Manage notification preferences',
    },
    {
      id: 'preferences',
      name: 'Preferences',
      icon: '⚙️',
      description: 'Customize your experience',
    },
    {
      id: 'privacy',
      name: 'Privacy',
      icon: '👁️',
      description: 'Control your privacy settings',
    },
    {
      id: 'billing',
      name: 'Billing',
      icon: '💳',
      description: 'Manage your subscription and payments',
    },
  ];

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h1>Settings</h1>
        <p>Manage your account and preferences</p>
      </div>

      <div className="settings-content">
        <div className="settings-sidebar">
          {categories.map((category) => (
            <button
              key={category.id}
              className={`settings-category-btn ${selectedCategory === category.id ? 'active' : ''}`}
              onClick={() => setSelectedCategory(category.id)}
            >
              <span className="category-icon">{category.icon}</span>
              <span className="category-name">{category.name}</span>
            </button>
          ))}
        </div>

        <div className="settings-main">
          {categories.map((category) => (
            selectedCategory === category.id && (
              <div key={category.id} className="settings-panel">
                <div className="panel-header">
                  <h2>{category.name}</h2>
                  <p>{category.description}</p>
                </div>
                <div className="panel-content">
                  <p>Settings for {category.name} will be displayed here.</p>
                </div>
              </div>
            )
          ))}
        </div>
      </div>

      <style jsx>{`
        .settings-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
          background-color: #f5f5f5;
          min-height: 100vh;
        }

        .settings-header {
          margin-bottom: 30px;
        }

        .settings-header h1 {
          font-size: 32px;
          font-weight: 700;
          color: #333;
          margin: 0 0 8px 0;
        }

        .settings-header p {
          font-size: 16px;
          color: #666;
          margin: 0;
        }

        .settings-content {
          display: flex;
          gap: 20px;
          background-color: white;
          border-radius: 8px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .settings-sidebar {
          width: 250px;
          border-right: 1px solid #e0e0e0;
          padding: 20px;
          background-color: #fafafa;
        }

        .settings-category-btn {
          width: 100%;
          padding: 12px 16px;
          margin-bottom: 8px;
          border: none;
          background-color: transparent;
          border-radius: 6px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 14px;
          color: #333;
          transition: all 0.2s ease;
          text-align: left;
        }

        .settings-category-btn:hover {
          background-color: #f0f0f0;
        }

        .settings-category-btn.active {
          background-color: #007bff;
          color: white;
          font-weight: 600;
        }

        .category-icon {
          font-size: 18px;
        }

        .category-name {
          flex: 1;
        }

        .settings-main {
          flex: 1;
          padding: 30px;
        }

        .settings-panel {
          animation: fadeIn 0.3s ease-in;
        }

        .panel-header {
          margin-bottom: 24px;
        }

        .panel-header h2 {
          font-size: 24px;
          font-weight: 600;
          color: #333;
          margin: 0 0 8px 0;
        }

        .panel-header p {
          font-size: 14px;
          color: #666;
          margin: 0;
        }

        .panel-content {
          padding: 20px;
          background-color: #f9f9f9;
          border-radius: 6px;
          border: 1px solid #e0e0e0;
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 768px) {
          .settings-content {
            flex-direction: column;
          }

          .settings-sidebar {
            width: 100%;
            border-right: none;
            border-bottom: 1px solid #e0e0e0;
            display: flex;
            gap: 10px;
            overflow-x: auto;
            padding: 10px;
          }

          .settings-category-btn {
            margin-bottom: 0;
            flex-shrink: 0;
          }

          .settings-main {
            padding: 20px;
          }
        }
      `}</style>
    </div>
  );
};

export default Settings;
