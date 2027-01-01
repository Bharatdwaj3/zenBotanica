
import {Home, Explore, NewSpecimen, PdfViewer, ComingSoon} from "./pages/index";
import Profile from "./pages/Profile";
import CompleteProfile from "./pages/CompleteProfile";
import NotFound from "./pages/NotFound";
import Unauthorized from "./pages/Unauthorized";
import Forbidden from "./pages/Forbidden";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import {Login, Signup} from "./auth/index";
import {Navbar} from "./components/index";
import {Footer} from "./layout/index";
import ContentDetails from "./pages/ContentDetails";
import ProductDetail from "./pages/ProductDetail";
import Questions from "./pages/Questions";
import EditProfile from "./pages/EditProfile";
import Botanists from "./pages/Botanists";
import BotanistProfile from "./pages/BotanistProfile";
import Essay from "./pages/Essay";
import EssayEditor from "./pages/EssayEditor";
import Cart from "./pages/Cart";
import Shop from "./pages/Shop";
import StaffShop from "./pages/StaffShop";
import Wishlist from "./pages/Wishlist";
import MyPlants from "./pages/MyPlants";
import Visits from "./pages/Visits";
import Supplies from "./pages/Supplies";
import MyOrders from "./pages/MyOrders";
import StaffOrders from "./pages/StaffOrders";

import {BrowserRouter as Router, Routes, Route} from 'react-router-dom';

function App() {

  return (
    <>
      <ErrorBoundary>
      <Router>
            <Navbar/>
          <Routes>
              <Route path="/" element={<Home/>}/>
              <Route path="/login" element={<Login/>}/>
              <Route path="/signup" element={<Signup/>}/>
              <Route path="/profile" element={<ProtectedRoute path="/profile"><Profile/></ProtectedRoute>}/>
              <Route path="/complete-profile" element={<ProtectedRoute path="/complete-profile"><CompleteProfile/></ProtectedRoute>}/>

              <Route path="/content/:id" element={<ContentDetails/>}/>
              <Route path="/explore" element={<Explore />} />
              <Route path="/shop" element={<Shop/>}/>
              <Route path="/shop/:id" element={<ProductDetail/>}/>
              <Route path="/staff/shop" element={<ProtectedRoute path="/staff/shop"><StaffShop/></ProtectedRoute>}/>
              <Route path="/cart" element={<ProtectedRoute path="/cart"><Cart/></ProtectedRoute>}/>
              <Route path="/wishlist" element={<ProtectedRoute path="/wishlist"><Wishlist/></ProtectedRoute>}/>
              <Route path="/my-plants" element={<ProtectedRoute path="/my-plants"><MyPlants/></ProtectedRoute>}/>
              <Route path="/visits" element={<ProtectedRoute path="/visits"><Visits/></ProtectedRoute>}/>
              <Route path="/supplies" element={<ProtectedRoute path="/supplies"><Supplies/></ProtectedRoute>}/>
              <Route path="/questions" element={<ProtectedRoute path="/questions"><Questions/></ProtectedRoute>}/>
              <Route path="/profile/edit" element={<ProtectedRoute path="/profile/edit"><EditProfile/></ProtectedRoute>}/>
              <Route path="/botanists" element={<ProtectedRoute path="/botanists"><Botanists/></ProtectedRoute>}/>
              <Route path="/botanists/:id" element={<ProtectedRoute path="/botanists/:id"><BotanistProfile/></ProtectedRoute>}/>
              <Route path="/botanists/:id/essays/:essayId" element={<ProtectedRoute path="/botanists/:id/essays/:essayId"><Essay/></ProtectedRoute>}/>
              <Route path="/essays/new" element={<ProtectedRoute path="/essays/new"><EssayEditor/></ProtectedRoute>}/>
              <Route path="/essays/:id/edit" element={<ProtectedRoute path="/essays/:id/edit"><EssayEditor/></ProtectedRoute>}/>
              <Route path="/orders" element={<ProtectedRoute path="/orders"><MyOrders/></ProtectedRoute>}/>
              <Route path="/staff/orders" element={<ProtectedRoute path="/staff/orders"><StaffOrders/></ProtectedRoute>}/>

              <Route path="/staff/new" element={<ProtectedRoute path="/staff/new"><NewSpecimen /></ProtectedRoute>} />
              <Route path="/read/:id" element={<ProtectedRoute path="/read/:id"><PdfViewer /></ProtectedRoute>} />
              <Route path="/coming-soon" element={<ComingSoon />} />
              <Route path="/unauthorized" element={<Unauthorized />} />
              <Route path="/forbidden" element={<Forbidden />} />
              <Route path="*" element={<NotFound />} />
              
            
          </Routes>
          <Footer/>
        </Router>
      </ErrorBoundary>
    </>
  )
}

export default App
