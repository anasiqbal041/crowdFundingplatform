"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { ethers } from "ethers";
import { toast } from "react-toastify"; 
import {
  CROWDFUNDING_ABI,
  CONTRACT_ADDRESS,
  SEPOLIA_NETWORK,
  SEPOLIA_RPCS,
} from "@/constants/abi";

const StateContext = createContext();

function createReadProvider(rpcUrl) {
  // Pass static network so ethers does not call eth_chainId / net_version first
  return new ethers.providers.JsonRpcProvider(rpcUrl, SEPOLIA_NETWORK);
}

export function StateContextProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [contract, setContract] = useState(null);
  const rpcIndex = useRef(0);

  const getReadContract = useCallback(() => {
    const rpc = SEPOLIA_RPCS[rpcIndex.current % SEPOLIA_RPCS.length];
    const provider = createReadProvider(rpc);
    return new ethers.Contract(CONTRACT_ADDRESS, CROWDFUNDING_ABI, provider);
  }, []);

  const rotateRpc = useCallback(() => {
    rpcIndex.current = (rpcIndex.current + 1) % SEPOLIA_RPCS.length;
  }, []);

  useEffect(() => {
    // Always use public RPC for reads — MetaMask can throw NETWORK_ERROR when locked/offline
    setContract(getReadContract());

    if (typeof window === "undefined" || !window.ethereum) return undefined;

    const syncAccount = async () => {
      try {
        const accounts = await window.ethereum.request({ method: "eth_accounts" });
        if (accounts[0]) setAddress(accounts[0]);
      } catch (err) {
        console.warn("Could not read wallet accounts", err);
      }
    };

    const onAccountsChanged = (accounts) => {
      setAddress(accounts[0] || null);
    };

    syncAccount();
    window.ethereum.on?.("accountsChanged", onAccountsChanged);

    return () => {
      window.ethereum.removeListener?.("accountsChanged", onAccountsChanged);
    };
  }, [getReadContract]);

  const connect = async () => {
    if (typeof window === "undefined" || !window.ethereum) {
      toast.error("MetaMask is not installed.");
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      setAddress(accounts[0]);

      const chainId = await window.ethereum.request({ method: "eth_chainId" });
      if (parseInt(chainId, 16) !== SEPOLIA_NETWORK.chainId) {
        try {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: "0xaa36a7" }],
          });
        } catch (switchErr) {
          if (switchErr?.code === 4902) {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: "0xaa36a7",
                  chainName: "Sepolia",
                  nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
                  rpcUrls: SEPOLIA_RPCS,
                  blockExplorerUrls: ["https://sepolia.etherscan.io"],
                },
              ],
            });
          } else {
            toast.error("Please switch MetaMask to Sepolia.");
          }
        }
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to connect wallet.");
    }
  };

  const getWritableContract = async () => {
    if (typeof window === "undefined" || !window.ethereum) {
      throw new Error("MetaMask is required");
    }
    const provider = new ethers.providers.Web3Provider(window.ethereum, "any");
    await provider.send("eth_requestAccounts", []);
    return new ethers.Contract(CONTRACT_ADDRESS, CROWDFUNDING_ABI, provider.getSigner());
  };

  const mapCampaigns = (campaigns) =>
    campaigns.map((campaign, i) => ({
      owner: campaign.owner,
      title: campaign.title,
      category: campaign.category,
      email: campaign.email,
      description: campaign.description,
      target: ethers.utils.formatEther(campaign.target.toString()),
      deadline: campaign.deadline.toNumber
        ? campaign.deadline.toNumber()
        : Number(campaign.deadline),
      amountCollected: ethers.utils.formatEther(campaign.amountCollected.toString()),
      image: campaign.image,
      pId: i,
      faqs: campaign.faqs?.map((f) => ({ question: f.question, answer: f.answer })) ?? [],
      packages: campaign.packages?.map((p) => ({ amount: p.amount, discount: p.discount })) ?? [],
    }));

  const getCampaigns = useCallback(async () => {
    let lastError;
    for (let attempt = 0; attempt < SEPOLIA_RPCS.length; attempt++) {
      try {
        const c = getReadContract();
        const campaigns = await c.getCampaigns();
        return mapCampaigns(campaigns);
      } catch (err) {
        lastError = err;
        console.warn(`RPC ${SEPOLIA_RPCS[rpcIndex.current]} failed, trying next…`, err?.message || err);
        rotateRpc();
      }
    }
    console.error("All Sepolia RPCs failed", lastError);
    return [];
  }, [getReadContract, rotateRpc]);

  const publishCampaign = async (form) => {
    try {
      const c = await getWritableContract();
      const tx = await c.createCampaign(
        address,
        form.title,
        form.category,
        form.email,
        form.description,
        form.target,
        new Date(form.deadline).getTime(),
        form.image,
        form.faqs,
        form.packages
      );
      const data = await tx.wait();
      console.log("contract call success", data);
    } catch (error) {
      console.log("contract call failure", error);
      throw error;
    }
  };

  const updateCampaign = async (form) => {
    try {
      const c = await getWritableContract();
      const tx = await c.updateCampaign(
        form.id,
        form.title,
        form.category,
        form.email,
        form.description,
        form.target,
        new Date(form.deadline).getTime(),
        form.image,
        form.faqs,
        form.packages
      );
      const data = await tx.wait();
      toast.success("Campaign updated successfully.");
      console.log("contract call success", data);
    } catch (error) {
      toast.error("Error while updating campaign, please try again");
      console.log("contract call failure", error);
      throw error;
    }
  };

  const deleteCampaign = async (pId) => {
    try {
      const c = await getWritableContract();
      const tx = await c.deleteCampaign(pId);
      const data = await tx.wait();
      toast.success("Campaign deleted successfully.");
      console.log("contract call success", data);
      return data;
    } catch (error) {
      toast.error("Error while deleting campaign, please try again");
      console.log("contract call failure", error);
    }
  };

  const getUserCampaigns = async () => {
    const all = await getCampaigns();
    return all.filter((c) => c.owner?.toLowerCase() === address?.toLowerCase());
  };

  const donate = async (pId, amount) => {
    try {
      const c = await getWritableContract();
      const tx = await c.donateToCampaign(pId, {
        value: ethers.utils.parseEther(amount),
      });
      return await tx.wait();
    } catch (err) {
      console.log("Error making donation", err);
    }
  };

  const payOutToCampaignTeam = async (pId) => {
    try {
      const c = await getWritableContract();
      const tx = await c.payOutToCampaignTeam(pId);
      const data = await tx.wait();
      toast.success("Campaign funds successfully withdrawn.");
      return data;
    } catch (err) {
      toast.error("Error occurred while withdrawing funds.");
      console.log("Error withdrawing funds", err);
    }
  };

  const getDonations = async (pId) => {
    try {
      const c = getReadContract();
      const donations = await c.getDonators(pId);
      return Array.from({ length: donations[0].length }, (_, i) => ({
        donator: donations[0][i],
        donation: ethers.utils.formatEther(donations[1][i].toString()),
      }));
    } catch (err) {
      console.warn("getDonations failed", err);
      return [];
    }
  };

  const getNumberOfCampaignsDonatedTo = async (donatorAddress) => {
    const all = await getCampaigns();
    let count = 0;
    for (const campaign of all) {
      const donations = await getDonations(campaign.pId);
      if (donations.some((d) => d.donator.toLowerCase() === donatorAddress.toLowerCase())) {
        count++;
      }
    }
    return count;
  };

  return (
    <StateContext.Provider
      value={{
        address,
        contract,
        connect,
        createCampaign: publishCampaign,
        getCampaigns,
        getUserCampaigns,
        donate,
        getDonations,
        payOutToCampaignTeam,
        updateCampaign,
        deleteCampaign,
        getNumberOfCampaignsDonatedTo,
      }}
    >
      {children}
    </StateContext.Provider>
  );
}

export const useStateContext = () => useContext(StateContext);
